// Shared chat and proposal types. Keep server orchestration out of this module.
import type { TokenUsage } from "@hacado/ai-core/types";
import type { AskUserRequest } from "@hacado/types/ai";

export type AvoSurfaceMode = "create" | "edit" | "list" | "other";

export type AvoContextSummary = {
  title?: string;
  slug?: string;
  dirtyFields?: string[];
  [key: string]: unknown;
};

/** Optional extra focus the user attaches for one turn (block, selection, …). */
export type AvoContextAttachment = {
  /** Surface-defined kind, e.g. "builder-block" or "gift-card-selection". */
  kind: string;
  id: string;
  label: string;
  data?: Record<string, unknown>;
};

export type AvoContext = {
  route: string;
  surface: string;
  entityType?: string | null;
  entityId?: string | null;
  mode: AvoSurfaceMode;
  summary?: AvoContextSummary;
  language?: string;
  actionId?: string;
  /** User-attached focus for this turn when the surface supports it. */
  attachment?: AvoContextAttachment | null;
  /** IANA timezone for the organization (e.g. America/New_York). */
  timeZone?: string;
  /** ISO timestamp for "now" when the request was built (optional client override). */
  nowIso?: string;
};

export type AvoChatMessage = {
  id?: string;
  role: "user" | "assistant";
  content: string;
};

export type AvoProposalBase = {
  id: string;
  title: string;
  summary?: string;
};

export type AvoAppointmentProposal = AvoProposalBase & {
  kind: "appointment";
  payload: Record<string, unknown>;
};

export type AvoCustomerProposal = AvoProposalBase & {
  kind: "customer";
  payload: Record<string, unknown>;
};

export type AvoCatalogProposal = AvoProposalBase & {
  kind: "catalog";
  payload: Record<string, unknown>;
};

export type AvoGenericProposal = AvoProposalBase & {
  kind: "generic";
  payload: Record<string, unknown>;
};

export type AvoProposal =
  | AvoAppointmentProposal
  | AvoCustomerProposal
  | AvoCatalogProposal
  | AvoGenericProposal;

export type AvoChatRequest = {
  message: string;
  context: AvoContext;
  history?: AvoChatMessage[];
  actionId?: string;
  organizationId: string;
  language?: string;
};

/** Admin chat input; organization and language are resolved from the session. */
export type AvoChatApiRequest = Pick<
  AvoChatRequest,
  "message" | "context" | "history" | "actionId"
> & {
  userMessageId?: string;
  conversationId?: string;
  replyToQuestion?: string | null;
};

export type AvoChatResult =
  | {
      status: "completed";
      text: string;
      proposals?: AvoProposal[];
      usage?: TokenUsage;
    }
  | { status: "off_topic"; text: string; usage?: TokenUsage }
  | {
      status: "waiting_for_user";
      text?: string;
      askUser: AskUserRequest;
      proposals?: AvoProposal[];
      usage?: TokenUsage;
    };

export type AvoApplyMode = "form_fill" | "save_and_link";

export type AvoApplyRequest = {
  proposal: AvoProposal;
  context: AvoContext;
  mode?: AvoApplyMode;
};

export type AvoApplyResult =
  | { status: "applied"; message?: string; editHref?: string }
  | { status: "form_fill"; proposal: AvoProposal }
  | { status: "error"; message: string };

export type AvoApplySuccessResponse = Exclude<
  AvoApplyResult,
  { status: "error" }
>;
