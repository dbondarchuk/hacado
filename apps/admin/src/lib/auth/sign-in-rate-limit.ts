import { getMemberLanguageForUser } from "@/lib/auth/member-language";
import { sendEmail } from "@/utils/email/send-email";
import { getLoggerFactory } from "@hacado/logger";
import { getRedisClient } from "@hacado/services/bullmq";
import { USERS_COLLECTION_NAME } from "@hacado/services/collections";
import { getDbConnection } from "@hacado/services/database";
import type { User as AuthUser } from "@hacado/types/users";
import { getAdminUrl } from "@hacado/utils/website";
import { APIError } from "better-auth/api";

const SIGN_IN_WINDOW_SECONDS = 15 * 60;
const MAX_ATTEMPTS_PER_EMAIL = 10;
const MAX_ATTEMPTS_PER_IP = 30;

async function consumeCounter(
  key: string,
  max: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; count: number }> {
  const redis = getRedisClient();
  const results = await redis
    .multi()
    .incr(key)
    .expire(key, windowSeconds, "NX")
    .exec();

  const count = results?.[0]?.[1];

  if (typeof count !== "number") {
    throw new TypeError(
      "Redis sign-in rate limit counter did not return a number",
    );
  }

  return { allowed: count <= max, count };
}

async function maybeNotifyExistingUserOfAttack({
  email,
  ip,
}: {
  email: string;
  ip: string | null;
}): Promise<void> {
  const logger = getLoggerFactory("SignInRateLimit")("notify");
  const redis = getRedisClient();
  const alertKey = `auth:signin:alert:${email}`;
  const claimed = await redis.set(
    alertKey,
    "1",
    "EX",
    SIGN_IN_WINDOW_SECONDS,
    "NX",
  );

  if (claimed !== "OK") {
    logger.debug(
      { email, ip },
      "Sign-in attack alert already sent this window",
    );

    return;
  }

  const db = await getDbConnection();
  const user = await db.collection<AuthUser>(USERS_COLLECTION_NAME).findOne({
    $expr: { $eq: [{ $toLower: "$email" }, email] },
  });

  if (!user?._id || !user.email) {
    logger.debug(
      { email, ip },
      "Sign-in attack on unknown email; no alert sent",
    );

    return;
  }

  const userId = String(user._id);
  const language = await getMemberLanguageForUser(userId);
  const resetPasswordUrl = `${getAdminUrl()}/auth/forgot-password`;

  try {
    await sendEmail("signInAttackAlert", user.email, language, {
      name: user.name || user.email,
      email: user.email,
      ip: ip || "unknown",
      attemptedAt: new Date().toISOString(),
      resetPasswordUrl,
    });

    logger.warn(
      { email: user.email, userId, ip },
      "Sent sign-in attack alert email",
    );
  } catch (error) {
    logger.error(
      { err: error, email: user.email, userId, ip },
      "Failed to send sign-in attack alert email",
    );
  }
}

export async function assertSignInAttemptAllowed({
  email,
  ip,
}: {
  email: string;
  ip: string | null;
}): Promise<void> {
  const logger = getLoggerFactory("SignInRateLimit")("assert");
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail) {
    return;
  }

  const emailResult = await consumeCounter(
    `auth:signin:email:${normalizedEmail}`,
    MAX_ATTEMPTS_PER_EMAIL,
    SIGN_IN_WINDOW_SECONDS,
  );

  if (!emailResult.allowed) {
    logger.warn(
      {
        email: normalizedEmail,
        ip,
        count: emailResult.count,
        max: MAX_ATTEMPTS_PER_EMAIL,
        windowSeconds: SIGN_IN_WINDOW_SECONDS,
      },
      "Sign-in blocked: email rate limit exceeded",
    );

    void maybeNotifyExistingUserOfAttack({
      email: normalizedEmail,
      ip,
    });

    throw new APIError("TOO_MANY_REQUESTS", {
      message: "Too many sign-in attempts. Please try again later.",
      code: "SIGN_IN_RATE_LIMITED",
    });
  }

  if (!ip) {
    return;
  }

  const ipResult = await consumeCounter(
    `auth:signin:ip:${ip}`,
    MAX_ATTEMPTS_PER_IP,
    SIGN_IN_WINDOW_SECONDS,
  );

  if (!ipResult.allowed) {
    logger.warn(
      {
        email: normalizedEmail,
        ip,
        count: ipResult.count,
        max: MAX_ATTEMPTS_PER_IP,
        windowSeconds: SIGN_IN_WINDOW_SECONDS,
      },
      "Sign-in blocked: IP rate limit exceeded",
    );

    throw new APIError("TOO_MANY_REQUESTS", {
      message: "Too many sign-in attempts. Please try again later.",
      code: "SIGN_IN_RATE_LIMITED",
    });
  }
}
