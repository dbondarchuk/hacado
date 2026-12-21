import { enforceApiKeyOrganization } from "@/lib/auth/api-key-organization-policy";
import { assertPublicSignupAllowed } from "@/lib/auth/assert-public-signup-allowed";
import {
  logBetterAuthRequestEnd,
  logBetterAuthRequestStart,
} from "@/lib/auth/auth-request-log";
import { getMemberLanguageForUser } from "@/lib/auth/member-language";
import { resolveMemberProfileFields } from "@/lib/auth/pending-member-profile";
import { teamAc, teamOrganizationRoles } from "@/lib/auth/permissions";
import { assertSignInAttemptAllowed } from "@/lib/auth/sign-in-rate-limit";
import { getClientIp } from "@/lib/auth/signup-geo";
import { getEnabledSocialAuthProviders } from "@/lib/auth/social-auth-providers";
import { persistPolarSubscriptionToOrganization } from "@/lib/billing/persist-polar-subscription";
import {
  applyPolarOrderPaidToSmsBalances,
  applyPolarOrderPaidToUserSlots,
} from "@/lib/billing/polar-order-paid";
import { sendEmail } from "@/utils/email/send-email";
import { apiKey } from "@better-auth/api-key";
import { languages, type Language } from "@hacado/i18n";
import { getLoggerFactory } from "@hacado/logger";
import {
  canInviteWithAvailableUsers,
  getPolarConfig,
  membershipLimitFromAvailableUsers,
  resolveAvailableUsers,
  resolvePlanTierFromOrganization,
} from "@hacado/services/billing";
import { getRedisClient } from "@hacado/services/bullmq";
import {
  MEMBERS_COLLECTION_NAME,
  USERS_COLLECTION_NAME,
} from "@hacado/services/collections";
import { ServicesContainer } from "@hacado/services/container";
import {
  getDbConnection,
  getDbConnectionSync,
} from "@hacado/services/database";
import { OrganizationSubscriptionStatus } from "@hacado/types/billing";
import type { WithDatabaseId } from "@hacado/types/database";
import { memberEventSource, systemEventSource } from "@hacado/types/events";
import type { Organization as OrganizationDbModel } from "@hacado/types/organizations";
import type {
  User as AuthUser,
  OrganizationMember,
  SessionUser,
} from "@hacado/types/users";
import { CLIENT_IP_HEADERS } from "@hacado/utils/client-ip";
import { getAdminUrl } from "@hacado/utils/website";
import { polar, portal, webhooks } from "@polar-sh/better-auth";
import { createPolarCore } from "@polar-sh/sdk/2026-10";
import {
  betterAuth,
  type Session as BetterAuthSession,
  type User as BetterAuthUser,
} from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import {
  APIError,
  createAuthMiddleware,
  getAuthoritativeSessionFromCtx,
} from "better-auth/api";
import {
  captcha,
  customSession,
  emailOTP,
  lastLoginMethod,
  organization,
} from "better-auth/plugins";
import { ObjectId } from "mongodb";
import { ApiError } from "next/dist/server/api-utils";

const memberProfileAdditionalFields = {
  email: {
    type: "string" as const,
    required: false,
    input: false,
  },
  name: {
    type: "string" as const,
    required: false,
    input: true,
  },
  phone: {
    type: "string" as const,
    required: false,
    input: true,
  },
  jobTitle: {
    type: "string" as const,
    required: false,
    input: true,
  },
  bio: {
    type: "string" as const,
    required: false,
    input: true,
  },
  language: {
    type: [...languages],
    required: false,
    input: true,
    defaultValue: "en",
  },
  image: {
    type: "string" as const,
    required: false,
    input: true,
  },
  status: {
    type: "string" as const,
    required: false,
    defaultValue: "active",
    input: false,
  },
  inactiveReason: {
    type: "string" as const,
    required: false,
    input: false,
  },
  inactivatedAt: {
    type: "date" as const,
    required: false,
    input: false,
  },
};

function buildSocialProviders() {
  const providers: Record<string, Record<string, unknown>> = {};

  if (
    process.env.GOOGLE_AUTH_CLIENT_ID &&
    process.env.GOOGLE_AUTH_CLIENT_SECRET
  ) {
    providers.google = {
      clientId: process.env.GOOGLE_AUTH_CLIENT_ID,
      clientSecret: process.env.GOOGLE_AUTH_CLIENT_SECRET,
      scope: ["email", "profile"],
    };
  }

  if (
    process.env.MICROSOFT_AUTH_CLIENT_ID &&
    process.env.MICROSOFT_AUTH_CLIENT_SECRET
  ) {
    providers.microsoft = {
      clientId: process.env.MICROSOFT_AUTH_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_AUTH_CLIENT_SECRET,
      tenantId: process.env.MICROSOFT_AUTH_TENANT_ID ?? "common",
      prompt: "select_account",
    };
  }

  if (process.env.ZOOM_AUTH_CLIENT_ID && process.env.ZOOM_AUTH_CLIENT_SECRET) {
    providers.zoom = {
      clientId: process.env.ZOOM_AUTH_CLIENT_ID,
      clientSecret: process.env.ZOOM_AUTH_CLIENT_SECRET,
    };
  }

  return providers;
}

const socialProviders = buildSocialProviders();
const trustedSocialProviders = getEnabledSocialAuthProviders();

export async function enrichSession({
  user,
  session,
}: {
  user: BetterAuthUser;
  session: BetterAuthSession;
}) {
  const db = await getDbConnection();
  const sessionActiveOrgId = (
    session as { activeOrganizationId?: string | null }
  ).activeOrganizationId;

  let member: OrganizationMember | null = null;

  if (sessionActiveOrgId) {
    member = await db
      .collection<OrganizationMember>(MEMBERS_COLLECTION_NAME)
      .findOne({
        organizationId: sessionActiveOrgId,
        userId: user.id,
        status: "active",
      });
  }

  if (!member) {
    member = await db
      .collection<OrganizationMember>(MEMBERS_COLLECTION_NAME)
      .find({ userId: user.id, status: "active" })
      .sort({ createdAt: 1 })
      .limit(1)
      .next();

    if (
      member &&
      session.token &&
      member.organizationId !== sessionActiveOrgId
    ) {
      await db
        .collection("sessions")
        .updateOne(
          { token: session.token },
          { $set: { activeOrganizationId: member.organizationId } },
        );
    }
  }

  if (!member) {
    const sessionUser = {
      ...user,
      organizationId: "",
      organizationInstalled: false,
      phone: "",
      language: "en" as Language,
      organizationName: "",
      organizationSlug: "",
      organizationDomain: "",
      role: "owner" as const,
      memberId: "",
      memberStatus: "active" as const,
      memberRole: "owner" as const,
      availableUsers: 1,
      allowAdditionalUsers: false,
      subscriptionStatus: OrganizationSubscriptionStatus.Active,
      subscriptionPlanTier: null,
      feesExempt: false,
      jobTitle: null as string | null,
      bio: null as string | null,
      calendarSources: [] as SessionUser["calendarSources"],
      meetingUrlProviderAppId: null as string | null,
    } as SessionUser;

    return {
      ...session,
      user: sessionUser,
    };
  }

  if (!member.email && user.email) {
    const email = user.email.toLowerCase();
    await db
      .collection(MEMBERS_COLLECTION_NAME)
      .updateOne({ _id: member._id as never }, { $set: { email } });

    member.email = email;
  }

  const organizationId = member.organizationId;
  const organization = await db
    .collection<WithDatabaseId<OrganizationDbModel>>("organizations")
    .findOne({
      _id: organizationId,
    });

  if (!organization) {
    throw new ApiError(400, "Organization not found");
  }

  const memberRole = member.role || ("owner" as const);
  const memberStatus = member.status || "active";
  const memberId =
    typeof member._id === "string" ? member._id : String(member._id);

  const availableUsers = resolveAvailableUsers(organization) ?? 1;

  return {
    ...session,
    user: {
      ...user,
      name: member.name || user.name || "",
      phone: member.phone || "",
      jobTitle: member.jobTitle ?? null,
      bio: member.bio ?? null,
      image: member.image ?? user.image ?? null,
      organizationInstalled: !!organization.isInstalled,
      organizationId,
      organizationName: organization.name ?? "",
      organizationSlug: organization.slug,
      organizationDomain: organization.domain ?? "",
      language: member.language || "en",
      role: memberRole,
      memberId,
      memberStatus,
      memberRole,
      availableUsers,
      allowAdditionalUsers: organization.allowAdditionalUsers ?? false,
      subscriptionStatus:
        organization.polarSubscriptionStatus ??
        OrganizationSubscriptionStatus.Active,
      subscriptionPlanTier: resolvePlanTierFromOrganization(organization),
      feesExempt: !!organization.feesExempt,
      calendarSources: member.calendarSources ?? [],
      meetingUrlProviderAppId: member.meetingUrlProviderAppId ?? null,
    } as SessionUser,
  };
}

export const auth = betterAuth({
  logger: {
    level: "info",
    log(level, message, ...args) {
      const logger = getLoggerFactory("BetterAuth")("internal");

      if (level === "error") {
        logger.error({ args }, message);
        return;
      }

      if (level === "warn") {
        logger.warn({ args }, message);
        return;
      }

      if (level === "debug") {
        logger.debug({ args }, message);
        return;
      }

      logger.info({ args }, message);
    },
  },
  trustedOrigins: async (request) => {
    const defaultOrigins = [
      process.env.BETTER_AUTH_TRUST_HOST || process.env.AUTH_TRUST_HOST || "",
      ...(process.env.NODE_ENV === "development"
        ? ["http://localhost:3001"]
        : []),
    ];

    if (!request) {
      return defaultOrigins;
    }

    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/auth/polar/webhooks")) {
      return ["*"];
    }

    return defaultOrigins;
  },
  database: (options: any) => {
    return mongodbAdapter(getDbConnectionSync(), {
      usePlural: true,
      transaction: false,
    })(options);
  },
  secondaryStorage: {
    get: async (key: string) => {
      return await getRedisClient().get(key);
    },
    getAndDelete: async (key: string) => {
      return await getRedisClient().getdel(key);
    },
    increment: async (key: string, ttl: number) => {
      if (!Number.isInteger(ttl) || ttl <= 0) {
        throw new TypeError("Redis increment TTL must be a positive integer");
      }

      const redis = getRedisClient();
      const results = await redis
        .multi()
        .incr(key)
        .expire(key, ttl, "NX")
        .exec();

      const value = results?.[0]?.[1];

      if (typeof value !== "number") {
        throw new TypeError("Redis increment did not return a number");
      }

      return value;
    },
    set: async (key: string, value: string, ttl?: number) => {
      if (ttl) {
        await getRedisClient().set(key, value, "EX", ttl);
      } else {
        await getRedisClient().set(key, value);
      }
    },
    delete: async (key: string) => {
      await getRedisClient().del(key);
    },
  },
  advanced: {
    database: {
      generateId: () => new ObjectId().toString(),
    },
    defaultCookieAttributes: {
      secure: true,
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
    },
    ipAddress: {
      ipAddressHeaders: [...CLIENT_IP_HEADERS],
    },
  },
  onAPIError: {
    errorURL: "/auth/error",
  },
  rateLimit: {
    enabled: true,
    storage: "secondary-storage",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": {
        window: 15 * 60,
        max: 10,
      },
      "/sign-up/email": {
        window: 15 * 60,
        max: 5,
      },
      "/request-password-reset": {
        window: 15 * 60,
        max: 5,
      },
      "/forget-password": {
        window: 15 * 60,
        max: 5,
      },
      "/email-otp/request-password-reset": {
        window: 15 * 60,
        max: 5,
      },
      "/email-otp/send-verification-otp": {
        window: 15 * 60,
        max: 5,
      },
      "/change-password": {
        window: 15 * 60,
        max: 5,
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      logBetterAuthRequestStart({
        path: ctx.path,
        method: ctx.request?.method,
        headers: ctx.headers,
        body: (ctx.body as Record<string, unknown> | null | undefined) ?? null,
        query:
          (ctx.query as Record<string, unknown> | null | undefined) ?? null,
      });

      const apiKeyPolicy = await enforceApiKeyOrganization(ctx, async () => {
        const rawSession = await getAuthoritativeSessionFromCtx(ctx);
        if (!rawSession) return null;

        const session = await enrichSession(rawSession);
        if (
          !session.user.organizationId ||
          !session.user.memberId ||
          session.user.memberStatus !== "active"
        ) {
          return null;
        }

        return session.user.organizationId;
      });

      if (apiKeyPolicy) return apiKeyPolicy;

      if (ctx.path === "/sign-in/email") {
        const email = typeof ctx.body?.email === "string" ? ctx.body.email : "";
        const { ip } = getClientIp(ctx.headers ?? new Headers());

        await assertSignInAttemptAllowed({ email, ip });
        return;
      }

      if (ctx.path !== "/sign-up/email") return;

      const email = typeof ctx.body?.email === "string" ? ctx.body.email : "";
      await assertPublicSignupAllowed({
        email,
        headers: ctx.headers ?? new Headers(),
        logContext: "sign-up/email",
      });
    }),
    after: createAuthMiddleware(async (ctx) => {
      logBetterAuthRequestEnd({
        path: ctx.path,
        method: ctx.request?.method,
        headers: ctx.headers,
        body: (ctx.body as Record<string, unknown> | null | undefined) ?? null,
        query:
          (ctx.query as Record<string, unknown> | null | undefined) ?? null,
        context: {
          returned: ctx.context.returned,
          newSession: ctx.context.newSession,
          session: ctx.context.session,
        },
      });

      const invalidatePaths = [
        "/sign-out",
        "/revoke-session",
        "/revoke-other-sessions",
        "/revoke-sessions",
        "/change-password",
        "/change-email",
        "/email-otp/change-email",
        "/unlink-account",
      ];

      if (!invalidatePaths.some((path) => ctx.path?.startsWith(path))) {
        return;
      }

      const session = ctx.context.session as
        | {
            session?: { id?: string; token?: string; userId?: string };
            user?: { id?: string; organizationId?: string };
            id?: string;
            token?: string;
            userId?: string;
          }
        | undefined;

      const userId =
        session?.user?.id || session?.session?.userId || session?.userId;

      const sessionId =
        session?.session?.id ||
        session?.session?.token ||
        session?.id ||
        session?.token;

      const organizationId = (
        session?.user as { organizationId?: string } | undefined
      )?.organizationId;

      if (!userId) return;

      try {
        const { invalidateSensitiveGrantsForSession } = await import(
          "@/lib/auth/sensitive-action"
        );

        await invalidateSensitiveGrantsForSession({
          userId,
          sessionId,
          organizationId,
        });
      } catch (error) {
        // Best-effort; fail-closed on next sensitive action if Redis is down.
        getLoggerFactory("BetterAuth")("invalidateSensitiveGrants").error(
          { err: error, userId, sessionId, organizationId, path: ctx.path },
          "Failed to invalidate sensitive grants after session event",
        );
      }
    }),
  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    requireEmailVerification: true,
    // Link-based reset kept as fallback; primary UX uses emailOTP.requestPasswordReset
    sendResetPassword: async ({ user, url, token }) => {
      const language = await getMemberLanguageForUser(user.id);
      await sendEmail("resetPassword", user.email, language, {
        url,
        token,
        name: user.name,
      });
    },
  },
  emailVerification: {
    // Multi-step signup sends OTP from the email-OTP step only.
    // Explicit false wins over requireEmailVerification (??), so sign-up
    // does not also fire sendVerificationEmail / OTP.
    sendOnSignUp: false,
    sendVerificationEmail: async () => {},
    autoSignInAfterVerification: true,
    expiresIn: 60 * 5,
  },
  user: {
    changeEmail: {
      enabled: true,
      // Link-based change kept as fallback; primary UX uses emailOTP change-email flow
      sendChangeEmailConfirmation: async ({ user, newEmail, url, token }) => {
        const language = await getMemberLanguageForUser(user.id);
        await sendEmail("changeEmail", user.email, language, {
          url,
          token,
          name: user.name,
          newEmail,
        });
      },
    },
  },
  ...(Object.keys(socialProviders).length > 0 ? { socialProviders } : {}),
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: trustedSocialProviders,
      // allowDifferentEmails: false,
      allowDifferentEmails: true,
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user, ctx) => {
          const email = typeof user.email === "string" ? user.email : "";
          if (!email || !ctx) return;

          const path = typeof ctx.path === "string" ? ctx.path : "";
          const isOAuthSignup =
            path.includes("/callback/") || path.includes("/oauth2/callback/");

          if (!isOAuthSignup && path !== "/sign-up/email") return;

          await assertPublicSignupAllowed({
            email,
            headers: ctx.headers ?? new Headers(),
            logContext: isOAuthSignup ? "oauth-sign-up" : "sign-up/email",
          });
        },
      },
      update: {
        after: async (user) => {
          if (!user.email || !user.id) return;

          const db = await getDbConnection();
          await db
            .collection(MEMBERS_COLLECTION_NAME)
            .updateMany(
              { userId: String(user.id) },
              { $set: { email: String(user.email).toLowerCase() } },
            );
        },
      },
    },
  },
  plugins: [
    ...(process.env.TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY
      ? [
          captcha({
            provider: "cloudflare-turnstile",
            secretKey: process.env.TURNSTILE_SECRET_KEY!,
            endpoints: [
              "/sign-in/email",
              "/sign-up/email",
              "/request-password-reset",
              "/email-otp/request-password-reset",
            ],
          }),
        ]
      : []),
    emailOTP({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 5,
      // Prefer client-controlled send on the email-OTP signup step so we never
      // race a link-based sendVerificationEmail. Override still routes any
      // internal verification triggers through OTP.
      overrideDefaultEmailVerification: true,
      sendVerificationOnSignUp: false,
      disableSignUp: true,
      changeEmail: {
        enabled: true,
        verifyCurrentEmail: true,
      },
      async sendVerificationOTP({ email, otp, type }) {
        const db = await getDbConnection();
        const user = await db
          .collection<AuthUser>(USERS_COLLECTION_NAME)
          .findOne({ email: email.toLowerCase() });

        const userId = user?._id ? String(user._id) : undefined;
        const language = userId
          ? await getMemberLanguageForUser(userId)
          : ("en" as Language);

        const name = user?.name || email;
        const template =
          type === "forget-password"
            ? "emailOtpPasswordReset"
            : type === "change-email"
              ? "emailOtpChangeEmail"
              : "emailOtpVerification";

        await sendEmail(template, email, language, { otp, name });
      },
    }),
    organization({
      organizationLimit: 1,
      ac: teamAc,
      roles: teamOrganizationRoles,
      invitationExpiresIn: 60 * 60 * 24 * 7,
      cancelPendingInvitationsOnReInvite: true,
      membershipLimit: async (_user, organizationDoc) => {
        const db = await getDbConnection();
        const org = await db
          .collection<OrganizationDbModel>("organizations")
          .findOne({ _id: organizationDoc.id });

        return membershipLimitFromAvailableUsers(resolveAvailableUsers(org));
      },
      schema: {
        member: {
          additionalFields: memberProfileAdditionalFields,
        },
      },
      sendInvitationEmail: async (data) => {
        const adminUrl = getAdminUrl();
        const url = `${adminUrl}/accept-invitation?invitationId=${data.id}`;
        const language = await getMemberLanguageForUser(
          data.inviter.user.id,
          data.organization.id,
        );

        await sendEmail("teamInvitation", data.email, language, {
          url,
          organizationName: data.organization.name,
          inviterName: data.inviter.user.name,
          role: data.role,
        });
      },
      requireEmailVerificationOnInvitation: false,
      organizationHooks: {
        beforeAddMember: async ({ member, user }) => {
          const profile = await resolveMemberProfileFields(user, {
            name: (member as { name?: string }).name,
            phone: (member as { phone?: string }).phone,
            language: (member as { language?: Language }).language,
            image: (member as { image?: string | null }).image,
          });

          return {
            data: {
              ...member,
              ...profile,
            },
          };
        },
        /**
         * Better Auth's acceptInvitation calls createMember directly and skips
         * beforeAddMember - apply signup profile fields here instead.
         */
        afterAcceptInvitation: async ({ invitation, member, user }) => {
          const profile = await resolveMemberProfileFields(user, {
            name: (member as { name?: string }).name,
            phone: (member as { phone?: string }).phone,
            language: (member as { language?: Language }).language,
            image: (member as { image?: string | null }).image,
          });

          const db = await getDbConnection();
          await db.collection(MEMBERS_COLLECTION_NAME).updateOne(
            {
              organizationId: member.organizationId,
              userId: user.id,
            },
            { $set: profile },
          );

          const teamService = ServicesContainer(
            member.organizationId,
          ).teamService;

          const created = await teamService.getMemberByUserId(user.id);
          if (created) {
            const memberId =
              typeof created._id === "string"
                ? created._id
                : String(created._id);

            await teamService.emitMemberCreated(
              created,
              memberEventSource(memberId),
              { invitationId: invitation.id },
            );
          }
        },
        afterCreateInvitation: async ({
          invitation,
          inviter,
          organization,
        }) => {
          const teamService = ServicesContainer(organization.id).teamService;
          const inviterMember = await teamService.getMemberByUserId(inviter.id);
          const source = inviterMember
            ? memberEventSource(
                typeof inviterMember._id === "string"
                  ? inviterMember._id
                  : String(inviterMember._id),
              )
            : systemEventSource;

          await teamService.emitInvitationCreated(
            {
              invitationId: invitation.id,
              email: invitation.email,
              role: String(invitation.role),
            },
            source,
          );
        },
        afterCancelInvitation: async ({
          invitation,
          cancelledBy,
          organization,
        }) => {
          const teamService = ServicesContainer(organization.id).teamService;
          const actorMember = await teamService.getMemberByUserId(
            cancelledBy.id,
          );

          const source = actorMember
            ? memberEventSource(
                typeof actorMember._id === "string"
                  ? actorMember._id
                  : String(actorMember._id),
              )
            : systemEventSource;

          await teamService.emitInvitationCanceled(
            {
              invitationId: invitation.id,
              email: invitation.email,
              role: String(invitation.role),
            },
            source,
          );
        },
        beforeCreateInvitation: async ({ invitation, organization: org }) => {
          const db = await getDbConnection();
          const email = invitation.email.toLowerCase();
          const existingUser = await db
            .collection("users")
            .findOne(
              { $expr: { $eq: [{ $toLower: "$email" }, email] } },
              { projection: { _id: 1 } },
            );

          if (existingUser) {
            const userId = String(existingUser._id);
            const existingMembership = await db
              .collection(MEMBERS_COLLECTION_NAME)
              .findOne({ userId }, { projection: { _id: 1 } });

            if (existingMembership) {
              throw new APIError("BAD_REQUEST", {
                message:
                  "The user is part of another organization. Please use another email address",
                code: "USER_ALREADY_IN_ORGANIZATION",
              });
            }
          }

          const orgDoc = await db
            .collection<OrganizationDbModel>("organizations")
            .findOne({ _id: org.id });

          const activeCount = await db
            .collection(MEMBERS_COLLECTION_NAME)
            .countDocuments({
              organizationId: org.id,
              status: "active",
            });

          if (
            !canInviteWithAvailableUsers(
              activeCount,
              resolveAvailableUsers(orgDoc),
            )
          ) {
            throw new APIError("BAD_REQUEST", {
              message:
                "No available user slots. Purchase more seats to invite.",
              code: "NO_AVAILABLE_USER_SLOTS",
            });
          }

          if (invitation.role === "owner") {
            throw new APIError("BAD_REQUEST", {
              message: "Cannot invite another owner",
              code: "INVALID_ROLE",
            });
          }
        },
        beforeRemoveMember: async ({ member }) => {
          if (member.role === "owner") {
            throw new APIError("BAD_REQUEST", {
              message: "Cannot remove the owner",
              code: "CANNOT_REMOVE_OWNER",
            });
          }
        },
      },
    }),
    polar({
      client: createPolarCore({
        accessToken: getPolarConfig().accessToken,
        environment: getPolarConfig().server,
      }),
      createCustomerOnSignUp: false,
      use: [
        portal(),
        webhooks({
          secret: process.env.POLAR_WEBHOOK_SECRET!,
          onSubscriptionCreated: async ({ data }) => {
            await persistPolarSubscriptionToOrganization(data);
          },
          onSubscriptionUpdated: async ({ data }) => {
            await persistPolarSubscriptionToOrganization(data);
          },
          onSubscriptionActive: async ({ data }) => {
            await persistPolarSubscriptionToOrganization(data);
          },
          onSubscriptionCanceled: async ({ data }) => {
            await persistPolarSubscriptionToOrganization(data);
          },
          onSubscriptionRevoked: async ({ data }) => {
            await persistPolarSubscriptionToOrganization(data);
          },
          onSubscriptionUncanceled: async ({ data }) => {
            await persistPolarSubscriptionToOrganization(data);
          },
          onOrderPaid: async ({ data }) => {
            await applyPolarOrderPaidToSmsBalances(data);
            await applyPolarOrderPaidToUserSlots(data);
          },
          onPayload: async ({ data }) => {
            console.log("onPayloadReceived", data);
          },
        }),
      ],
    }),
    apiKey({
      requireName: true,
      defaultPrefix: "hac_",
      enableMetadata: true,
      rateLimit: { enabled: true, timeWindow: 60_000, maxRequests: 2400 },
    }),
    customSession(enrichSession),
    lastLoginMethod(),
  ],
});

export type Session = Omit<typeof auth.$Infer.Session, "user"> & {
  user: SessionUser;
};

export type User = SessionUser;
