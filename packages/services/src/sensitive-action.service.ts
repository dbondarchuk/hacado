import { getLoggerFactory } from "@hacado/logger";
import {
  CRITICAL_GRANT_TTL_SECONDS,
  ELEVATED_GRANT_TTL_SECONDS,
  OAUTH_RECONNECT_ALLOW_TTL_SECONDS,
  SENSITIVE_OTP_MAX_ATTEMPTS,
  SENSITIVE_OTP_RESEND_COOLDOWN_SECONDS,
  SENSITIVE_OTP_TTL_SECONDS,
  SensitiveActionError,
  type AssertCriticalInput,
  type AssertElevatedInput,
  type CriticalGrant,
  type ElevatedGrant,
  type IssueCriticalGrantInput,
  type IssueElevatedGrantInput,
  type OAuthReconnectAllowInput,
  type SensitiveActionActor,
  type SensitiveVerifyMethod,
} from "@hacado/types/auth/sensitive-action";
import type { ISensitiveActionService } from "@hacado/types/services";
import type { Redis } from "ioredis";
import { createHash, randomInt } from "node:crypto";
import { BaseService } from "./services/base.service";

const CONSUME_CRITICAL_LUA = `
local value = redis.call("GET", KEYS[1])
if not value then
  return nil
end
redis.call("DEL", KEYS[1])
return value
`;

function hashOtp(otp: string): string {
  return createHash("sha256").update(otp).digest("hex");
}

function resourcePart(resourceId?: string): string {
  return resourceId && resourceId.length > 0 ? resourceId : "-";
}

export class SensitiveActionService
  extends BaseService
  implements ISensitiveActionService
{
  public constructor(
    organizationId: string,
    private readonly redis: Redis,
  ) {
    super("SensitiveActionService", organizationId);
  }

  public async assertElevated(
    input: AssertElevatedInput,
  ): Promise<ElevatedGrant> {
    const logger = this.loggerFactory("assertElevated");
    this.assertOrg(input.organizationId);

    try {
      const raw = await this.redis.get(this.elevatedKey(input));

      if (!raw) {
        throw new SensitiveActionError("needs_reauth", 403, undefined, {
          level: "elevated",
          scope: input.scope,
        });
      }

      const grant = JSON.parse(raw) as ElevatedGrant;

      if (
        grant.level !== "elevated" ||
        grant.scope !== input.scope ||
        grant.userId !== input.userId ||
        grant.sessionId !== input.sessionId ||
        grant.organizationId !== input.organizationId
      ) {
        throw new SensitiveActionError("needs_reauth", 403, undefined, {
          level: "elevated",
          scope: input.scope,
        });
      }

      return grant;
    } catch (error) {
      if (error instanceof SensitiveActionError) throw error;

      logger.error({ err: error }, "Redis unavailable for elevated assert");
      throw new SensitiveActionError("redis_unavailable", 503);
    }
  }

  public async assertAndConsumeCritical(
    input: AssertCriticalInput,
  ): Promise<CriticalGrant> {
    const logger = this.loggerFactory("assertAndConsumeCritical");
    this.assertOrg(input.organizationId);
    const key = this.criticalKey(input);

    try {
      if (input.operationId) {
        const claimKey = `${key}:claim:${input.operationId}`;
        const claimedRaw = await this.redis.get(claimKey);

        if (claimedRaw) {
          return JSON.parse(claimedRaw) as CriticalGrant;
        }

        const raw = await this.redis.get(key);

        if (!raw) {
          throw new SensitiveActionError("needs_reauth", 403, undefined, {
            level: "critical",
            action: input.action,
          });
        }

        const grant = this.parseCriticalGrant(raw, input);
        const moved = await this.redis
          .multi()
          .set(
            claimKey,
            JSON.stringify(grant),
            "EX",
            CRITICAL_GRANT_TTL_SECONDS,
            "NX",
          )
          .del(key)
          .exec();

        const setResult = moved?.[0]?.[1];

        if (setResult !== "OK") {
          const raced = await this.redis.get(claimKey);

          if (raced) {
            return JSON.parse(raced) as CriticalGrant;
          }

          throw new SensitiveActionError("needs_reauth", 403, undefined, {
            level: "critical",
            action: input.action,
          });
        }

        return grant;
      }

      const raw = (await this.redis.eval(CONSUME_CRITICAL_LUA, 1, key)) as
        | string
        | null;

      if (!raw) {
        throw new SensitiveActionError("needs_reauth", 403, undefined, {
          level: "critical",
          action: input.action,
        });
      }

      return this.parseCriticalGrant(raw, input);
    } catch (error) {
      if (error instanceof SensitiveActionError) throw error;

      logger.error({ err: error }, "Redis unavailable for critical assert");
      throw new SensitiveActionError("redis_unavailable", 503);
    }
  }

  public async issueElevatedGrant(
    input: IssueElevatedGrantInput,
  ): Promise<ElevatedGrant> {
    const logger = this.loggerFactory("issueElevatedGrant");
    this.assertOrg(input.organizationId);

    const grant: ElevatedGrant = {
      userId: input.userId,
      sessionId: input.sessionId,
      organizationId: input.organizationId,
      level: "elevated",
      scope: input.scope,
      verifiedAt: Date.now(),
      method: input.method,
    };

    try {
      await this.redis.set(
        this.elevatedKey(input),
        JSON.stringify(grant),
        "EX",
        ELEVATED_GRANT_TTL_SECONDS,
      );
    } catch (error) {
      logger.error({ err: error }, "Redis unavailable for elevated grant");
      throw new SensitiveActionError("redis_unavailable", 503);
    }

    return grant;
  }

  public async issueCriticalGrant(
    input: IssueCriticalGrantInput,
  ): Promise<CriticalGrant> {
    const logger = this.loggerFactory("issueCriticalGrant");
    this.assertOrg(input.organizationId);

    const grant: CriticalGrant = {
      userId: input.userId,
      sessionId: input.sessionId,
      organizationId: input.organizationId,
      level: "critical",
      action: input.action,
      resourceId: input.resourceId,
      verifiedAt: Date.now(),
      method: input.method,
    };

    try {
      await this.redis.set(
        this.criticalKey(input),
        JSON.stringify(grant),
        "EX",
        CRITICAL_GRANT_TTL_SECONDS,
      );
    } catch (error) {
      logger.error({ err: error }, "Redis unavailable for critical grant");
      throw new SensitiveActionError("redis_unavailable", 503);
    }

    return grant;
  }

  public async createSensitiveOtpChallenge(
    actor: SensitiveActionActor & {
      email: string;
      level: "elevated" | "critical";
      scope?: string;
      action?: string;
      resourceId?: string;
    },
  ): Promise<{ expiresInSeconds: number; cooldownSeconds: number }> {
    const logger = this.loggerFactory("createSensitiveOtpChallenge");
    this.assertOrg(actor.organizationId);
    const challengeKey = this.otpChallengeKey(actor);
    const cooldownKey = `${challengeKey}:cooldown`;

    try {
      const cooldown = await this.redis.set(
        cooldownKey,
        "1",
        "EX",
        SENSITIVE_OTP_RESEND_COOLDOWN_SECONDS,
        "NX",
      );

      if (cooldown !== "OK") {
        throw new SensitiveActionError("otp_cooldown", 429);
      }

      const otp = String(randomInt(100000, 1000000));
      const purpose = this.otpPurpose(actor);
      const payload = {
        hash: hashOtp(otp),
        attempts: 0,
        email: actor.email.toLowerCase(),
        level: actor.level,
        scope: purpose.scope,
        action: purpose.action,
        resourceId: purpose.resourceId,
        createdAt: Date.now(),
      };

      await this.redis.set(
        challengeKey,
        JSON.stringify(payload),
        "EX",
        SENSITIVE_OTP_TTL_SECONDS,
      );

      // Stash plaintext briefly for the caller to email (never logged).
      await this.redis.set(`${challengeKey}:plain`, otp, "EX", 30);

      return {
        expiresInSeconds: SENSITIVE_OTP_TTL_SECONDS,
        cooldownSeconds: SENSITIVE_OTP_RESEND_COOLDOWN_SECONDS,
      };
    } catch (error) {
      if (error instanceof SensitiveActionError) throw error;

      logger.error({ err: error }, "Redis unavailable for OTP challenge");
      throw new SensitiveActionError("redis_unavailable", 503);
    }
  }

  public async takeSensitiveOtpPlaintext(
    actor: SensitiveActionActor & {
      level: "elevated" | "critical";
      scope?: string;
      action?: string;
      resourceId?: string;
    },
  ): Promise<string | null> {
    const key = `${this.otpChallengeKey(actor)}:plain`;

    try {
      const otp = await this.redis.eval(CONSUME_CRITICAL_LUA, 1, key);

      // Missing key returns null from Lua; only Redis failures throw.
      if (typeof otp !== "string" || otp.length === 0) {
        return null;
      }

      return otp;
    } catch {
      throw new SensitiveActionError("redis_unavailable", 503);
    }
  }

  public async verifySensitiveOtp(
    actor: SensitiveActionActor & {
      otp: string;
      level: "elevated" | "critical";
      scope?: string;
      action?: string;
      resourceId?: string;
    },
  ): Promise<{ method: SensitiveVerifyMethod }> {
    const logger = this.loggerFactory("verifySensitiveOtp");
    this.assertOrg(actor.organizationId);
    const challengeKey = this.otpChallengeKey(actor);

    try {
      const raw = await this.redis.get(challengeKey);

      if (!raw) {
        throw new SensitiveActionError("invalid_otp", 400);
      }

      const row = JSON.parse(raw) as {
        hash: string;
        attempts: number;
        level: string;
        scope?: string;
        action?: string;
        resourceId?: string;
      };

      const purpose = this.otpPurpose(actor);

      if (
        row.level !== actor.level ||
        row.scope !== purpose.scope ||
        row.action !== purpose.action ||
        (row.resourceId ?? undefined) !== (purpose.resourceId ?? undefined)
      ) {
        throw new SensitiveActionError("invalid_otp", 400);
      }

      if (row.attempts >= SENSITIVE_OTP_MAX_ATTEMPTS) {
        await this.redis.del(challengeKey);
        throw new SensitiveActionError("otp_exhausted", 400);
      }

      if (row.hash !== hashOtp(actor.otp.trim())) {
        row.attempts += 1;
        const ttl = await this.redis.ttl(challengeKey);
        await this.redis.set(
          challengeKey,
          JSON.stringify(row),
          "EX",
          ttl > 0 ? ttl : SENSITIVE_OTP_TTL_SECONDS,
        );

        if (row.attempts >= SENSITIVE_OTP_MAX_ATTEMPTS) {
          await this.redis.del(challengeKey);
          throw new SensitiveActionError("otp_exhausted", 400);
        }

        throw new SensitiveActionError("invalid_otp", 400);
      }

      await this.redis.del(challengeKey);
      return { method: "email_otp" };
    } catch (error) {
      if (error instanceof SensitiveActionError) throw error;

      logger.error({ err: error }, "Redis unavailable for OTP verify");
      throw new SensitiveActionError("redis_unavailable", 503);
    }
  }

  public async allowOAuthReconnect(
    input: OAuthReconnectAllowInput,
  ): Promise<void> {
    this.assertOrg(input.organizationId);

    try {
      await this.redis.set(
        this.oauthReconnectKey(input),
        JSON.stringify({
          userId: input.userId,
          sessionId: input.sessionId,
          organizationId: input.organizationId,
          appId: input.appId,
          createdAt: Date.now(),
        }),
        "EX",
        OAUTH_RECONNECT_ALLOW_TTL_SECONDS,
      );
    } catch {
      throw new SensitiveActionError("redis_unavailable", 503);
    }
  }

  public async consumeOAuthReconnectAllow(input: {
    organizationId: string;
    appId: string;
  }): Promise<boolean> {
    const key = this.oauthReconnectKey(input);

    try {
      const raw = (await this.redis.eval(CONSUME_CRITICAL_LUA, 1, key)) as
        | string
        | null;

      return !!raw;
    } catch {
      throw new SensitiveActionError("redis_unavailable", 503);
    }
  }

  public async hasOAuthReconnectAllow(input: {
    organizationId: string;
    appId: string;
  }): Promise<boolean> {
    try {
      const raw = await this.redis.get(this.oauthReconnectKey(input));
      return !!raw;
    } catch {
      throw new SensitiveActionError("redis_unavailable", 503);
    }
  }

  public async invalidateSessionGrants(
    actor: Pick<SensitiveActionActor, "userId" | "sessionId">,
  ): Promise<void> {
    await this.deleteByPattern(
      `auth:sensitive:${actor.userId}:${actor.sessionId}:*`,
    );
  }

  public async invalidateUserGrants(userId: string): Promise<void> {
    await this.deleteByPattern(`auth:sensitive:${userId}:*`);
  }

  private parseCriticalGrant(
    raw: string,
    input: AssertCriticalInput,
  ): CriticalGrant {
    const grant = JSON.parse(raw) as CriticalGrant;

    if (
      grant.level !== "critical" ||
      grant.action !== input.action ||
      (grant.resourceId ?? undefined) !== (input.resourceId ?? undefined) ||
      grant.userId !== input.userId ||
      grant.sessionId !== input.sessionId ||
      grant.organizationId !== input.organizationId
    ) {
      throw new SensitiveActionError("needs_reauth", 403, undefined, {
        level: "critical",
        action: input.action,
      });
    }

    return grant;
  }

  private elevatedKey(
    input: Pick<
      SensitiveActionActor,
      "userId" | "sessionId" | "organizationId"
    > & { scope: string },
  ): string {
    return `auth:sensitive:${input.userId}:${input.sessionId}:${input.organizationId}:elevated:${input.scope}`;
  }

  private criticalKey(
    input: Pick<
      SensitiveActionActor,
      "userId" | "sessionId" | "organizationId"
    > & { action: string; resourceId?: string },
  ): string {
    return `auth:sensitive:${input.userId}:${input.sessionId}:${input.organizationId}:critical:${input.action}:${resourcePart(input.resourceId)}`;
  }

  private otpPurpose(
    actor: SensitiveActionActor & {
      level: string;
      scope?: string;
      action?: string;
      resourceId?: string;
    },
  ): {
    keySuffix: string;
    scope?: string;
    action?: string;
    resourceId?: string;
  } {
    if (actor.level === "elevated") {
      const scope = actor.scope ?? "refund";

      return { keySuffix: `elevated:${scope}`, scope };
    }

    const action = actor.action ?? "-";
    const resourceId = actor.resourceId;

    return {
      keySuffix: `critical:${action}:${resourcePart(resourceId)}`,
      action,
      resourceId,
    };
  }

  private otpChallengeKey(
    actor: SensitiveActionActor & {
      level: string;
      scope?: string;
      action?: string;
      resourceId?: string;
    },
  ): string {
    const { keySuffix } = this.otpPurpose(actor);

    return `auth:sensitive-otp:${actor.userId}:${actor.sessionId}:${actor.organizationId}:${keySuffix}`;
  }

  private oauthReconnectKey(input: {
    organizationId: string;
    appId: string;
  }): string {
    return `auth:sensitive:oauth-reconnect:${input.organizationId}:${input.appId}`;
  }

  private assertOrg(organizationId: string): void {
    if (organizationId !== this.organizationId) {
      throw new SensitiveActionError("forbidden", 403);
    }
  }

  private async deleteByPattern(pattern: string): Promise<void> {
    const logger = getLoggerFactory("SensitiveActionService")(
      "deleteByPattern",
    );

    try {
      let cursor = "0";

      do {
        const [next, keys] = await this.redis.scan(
          cursor,
          "MATCH",
          pattern,
          "COUNT",
          100,
        );

        cursor = next;

        if (keys.length > 0) {
          await this.redis.del(...keys);
        }
      } while (cursor !== "0");
    } catch (error) {
      logger.error({ err: error, pattern }, "Failed to invalidate grants");
      throw new SensitiveActionError("redis_unavailable", 503);
    }
  }
}
