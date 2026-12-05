export const SENSITIVE_LEVELS = ["elevated", "critical"] as const;
export type SensitiveLevel = (typeof SENSITIVE_LEVELS)[number];

export const ELEVATED_SCOPES = ["refund"] as const;
export type ElevatedScope = (typeof ELEVATED_SCOPES)[number];

export const CRITICAL_ACTIONS = [
  "payment-credentials-change",
  "payment-reconnect",
  "app-url-change",
  "app-disconnect",
  "payment-default-change",
  "domain-change",
] as const;

export type CriticalAction = (typeof CRITICAL_ACTIONS)[number];

export const SENSITIVE_VERIFY_METHODS = ["password", "email_otp"] as const;
export type SensitiveVerifyMethod = (typeof SENSITIVE_VERIFY_METHODS)[number];

export const ELEVATED_GRANT_TTL_SECONDS = 15 * 60;
export const CRITICAL_GRANT_TTL_SECONDS = 2 * 60;
export const SENSITIVE_OTP_TTL_SECONDS = 5 * 60;
export const SENSITIVE_OTP_RESEND_COOLDOWN_SECONDS = 60;
export const SENSITIVE_OTP_MAX_ATTEMPTS = 5;
export const OAUTH_RECONNECT_ALLOW_TTL_SECONDS = 10 * 60;

export type ElevatedGrant = {
  userId: string;
  sessionId: string;
  organizationId: string;
  level: "elevated";
  scope: ElevatedScope;
  verifiedAt: number;
  method: SensitiveVerifyMethod;
};

export type CriticalGrant = {
  userId: string;
  sessionId: string;
  organizationId: string;
  level: "critical";
  action: CriticalAction;
  resourceId?: string;
  verifiedAt: number;
  method: SensitiveVerifyMethod;
};

export type SensitiveGrant = ElevatedGrant | CriticalGrant;

export type SensitiveActionActor = {
  userId: string;
  sessionId: string;
  organizationId: string;
};

export type AssertElevatedInput = SensitiveActionActor & {
  scope: ElevatedScope;
};

export type AssertCriticalInput = SensitiveActionActor & {
  action: CriticalAction;
  resourceId?: string;
  /** When set, claim for this operation id (retry-safe). */
  operationId?: string;
};

export type IssueElevatedGrantInput = SensitiveActionActor & {
  scope: ElevatedScope;
  method: SensitiveVerifyMethod;
};

export type IssueCriticalGrantInput = SensitiveActionActor & {
  action: CriticalAction;
  resourceId?: string;
  method: SensitiveVerifyMethod;
};

export type OAuthReconnectAllowInput = {
  organizationId: string;
  appId: string;
  userId: string;
  sessionId: string;
};

export type SensitiveActionErrorCode =
  | "needs_reauth"
  | "redis_unavailable"
  | "invalid_otp"
  | "otp_cooldown"
  | "otp_exhausted"
  | "unauthorized"
  | "forbidden"
  | "invalid_request";

export class SensitiveActionError extends Error {
  public readonly code: SensitiveActionErrorCode;
  public readonly status: number;
  public readonly level?: SensitiveLevel;
  public readonly action?: CriticalAction;
  public readonly scope?: ElevatedScope;

  constructor(
    code: SensitiveActionErrorCode,
    status: number,
    message?: string,
    meta?: {
      level?: SensitiveLevel;
      action?: CriticalAction;
      scope?: ElevatedScope;
    },
  ) {
    super(message ?? code);
    this.name = "SensitiveActionError";
    this.code = code;
    this.status = status;
    this.level = meta?.level;
    this.action = meta?.action;
    this.scope = meta?.scope;
  }
}
