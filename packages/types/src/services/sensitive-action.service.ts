import type {
  AssertCriticalInput,
  AssertElevatedInput,
  CriticalGrant,
  ElevatedGrant,
  IssueCriticalGrantInput,
  IssueElevatedGrantInput,
  OAuthReconnectAllowInput,
  SensitiveActionActor,
  SensitiveVerifyMethod,
} from "../auth/sensitive-action";

export type ISensitiveActionService = {
  assertElevated(input: AssertElevatedInput): Promise<ElevatedGrant>;
  assertAndConsumeCritical(input: AssertCriticalInput): Promise<CriticalGrant>;
  issueElevatedGrant(input: IssueElevatedGrantInput): Promise<ElevatedGrant>;
  issueCriticalGrant(input: IssueCriticalGrantInput): Promise<CriticalGrant>;
  createSensitiveOtpChallenge(
    actor: SensitiveActionActor & {
      email: string;
      level: "elevated" | "critical";
      scope?: string;
      action?: string;
      resourceId?: string;
    },
  ): Promise<{ expiresInSeconds: number; cooldownSeconds: number }>;
  takeSensitiveOtpPlaintext(
    actor: SensitiveActionActor & {
      level: "elevated" | "critical";
      scope?: string;
      action?: string;
      resourceId?: string;
    },
  ): Promise<string | null>;
  verifySensitiveOtp(
    actor: SensitiveActionActor & {
      otp: string;
      level: "elevated" | "critical";
      scope?: string;
      action?: string;
      resourceId?: string;
    },
  ): Promise<{ method: SensitiveVerifyMethod }>;
  allowOAuthReconnect(input: OAuthReconnectAllowInput): Promise<void>;
  /** Atomic consume by organization + app (OAuth callback has no session). */
  consumeOAuthReconnectAllow(input: {
    organizationId: string;
    appId: string;
  }): Promise<boolean>;
  hasOAuthReconnectAllow(input: {
    organizationId: string;
    appId: string;
  }): Promise<boolean>;
  invalidateSessionGrants(
    actor: Pick<SensitiveActionActor, "userId" | "sessionId">,
  ): Promise<void>;
  invalidateUserGrants(userId: string): Promise<void>;
};
