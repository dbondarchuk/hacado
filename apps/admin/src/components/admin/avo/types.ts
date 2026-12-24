import { AVO_CONTEXT_MESSAGE_LIMIT } from "@hacado/ai-avo/context-window";
import type {
  AvoContext,
  AvoContextAttachment,
  AvoProposal,
} from "@hacado/ai-avo/contracts";
import type { AskUserRequest } from "@hacado/types/ai";
import type {
  AiChatMessage,
  AiChatStreamSegment,
} from "@hacado/ui-admin-kit/ai";

export type AvoProposalOutcome = "applied" | "dismissed" | "ignored";

export function removeAvoMessageMedia(
  messages: AvoChatMessage[],
  messageId: string,
): AvoChatMessage[] {
  return messages.map((message) =>
    message.id === messageId
      ? {
          ...message,
          segments: message.segments?.filter(
            (segment) => segment.type !== "media",
          ),
        }
      : message,
  );
}

export type AvoChatMessage = AiChatMessage & {
  deliveryPending?: boolean;
  taskId?: string;
  taskResultEventId?: string;
  uncertainProposalIds?: string[];
  proposals?: AvoProposal[];
  /** @deprecated Prefer proposalStatuses; kept for older saved chats. */
  appliedProposalIds?: string[];
  proposalStatuses?: Record<string, AvoProposalOutcome>;
  attachment?: AvoContextAttachment | null;
};

export function pruneAvoMediaOutsideContext(
  messages: AvoChatMessage[],
): AvoChatMessage[] {
  const cutoff = Math.max(0, messages.length - AVO_CONTEXT_MESSAGE_LIMIT);

  return messages.map((message, index) =>
    index < cutoff && message.segments
      ? {
          ...message,
          imageAnalysis: undefined,
          segments: message.segments.filter(
            (segment) => segment.type !== "media",
          ),
        }
      : message,
  );
}

export function getAvoProposalOutcome(
  message: Pick<AvoChatMessage, "proposalStatuses" | "appliedProposalIds">,
  proposalId: string,
): AvoProposalOutcome | "pending" {
  const status = message.proposalStatuses?.[proposalId];
  if (status) return status;

  if (message.appliedProposalIds?.includes(proposalId)) return "applied";

  return "pending";
}

export function withAvoProposalOutcome(
  message: AvoChatMessage,
  proposalId: string,
  outcome: AvoProposalOutcome,
): AvoChatMessage {
  return {
    ...message,
    proposalStatuses: {
      ...(message.proposalStatuses ?? {}),
      [proposalId]: outcome,
    },
  };
}

/** Mark every still-pending proposal on assistant messages as ignored. */
export function markPendingAvoProposalsIgnored(
  messages: AvoChatMessage[],
): AvoChatMessage[] {
  return messages.map((entry) => {
    if (entry.role !== "assistant" || !entry.proposals?.length) return entry;

    let changed = false;
    const proposalStatuses = { ...(entry.proposalStatuses ?? {}) };

    for (const proposal of entry.proposals) {
      if (getAvoProposalOutcome(entry, proposal.id) !== "pending") continue;
      if (
        entry.taskId &&
        (proposal.payload?.avoBuilderAction ||
          proposal.payload?.avoFormAction ||
          proposal.payload?.avoEditorAction)
      ) {
        continue;
      }

      proposalStatuses[proposal.id] = "ignored";
      changed = true;
    }

    if (!changed) return entry;

    return { ...entry, proposalStatuses };
  });
}

export type AvoSurfaceTurnInput = {
  message: string;
  requestId?: string;
  userMessageId?: string;
  conversationId?: string;
  messages?: AvoChatMessage[];
  replyToQuestion?: string | null;
  imageKeys?: string[];
  onImageAnalysis?: (analysis: string) => void;
  actionId?: string;
  attachment?: AvoContextAttachment | null;
  signal?: AbortSignal;
  onProgress?: (label: string) => void;
  onTextDelta?: (text: string) => void;
  onMedia?: (media: {
    storageKey: string;
    url: string;
    labelKey: string;
    viewport?: string;
  }) => void;
};

export type AvoSurfaceTurnResult =
  | {
      status: "completed";
      text: string;
      applied?: boolean;
      proposals?: AvoProposal[];
      taskId?: string;
      taskResultEventId?: string;
    }
  | {
      status: "waiting_for_user";
      text?: string;
      askUser: AskUserRequest;
      proposals?: AvoProposal[];
      taskId?: string;
      taskResultEventId?: string;
    }
  | { status: "error"; message: string };

export type AvoSurfaceAdapter = {
  surface: string;
  getContext: () => AvoContext;
  prepareBackgroundTurn?: (input: {
    message: string;
    actionId?: string;
    attachment?: AvoContextAttachment | null;
  }) => {
    kind: "app_editor";
    appId: string;
    surface: string;
    request: Record<string, unknown>;
    snapshot: Record<string, unknown>;
  };
  fillForm?: (proposal: AvoProposal) => void | Promise<void>;
  /** Live candidate the user can attach for extra focus (block, selection, …). */
  getAttachable?: () => AvoContextAttachment | null;
  /** Focus an attached item in the host UI (optional). */
  focusAttachment?: (attachment: AvoContextAttachment) => void;
  /** Prepare and submit a persistent builder task from the live document. */
  runTurn?: (input: AvoSurfaceTurnInput) => Promise<AvoSurfaceTurnResult>;
  browserAction?: (
    action: Record<string, unknown>,
    apply: boolean,
  ) => Promise<void>;
};

export type PendingAvoProposal = {
  messageId: string;
  proposal: AvoProposal;
};

export function deriveContextFromPathname(pathname: string): AvoContext {
  const route = pathname;

  if (pathname.includes("/dashboard/appointments")) {
    const idMatch = pathname.match(/\/dashboard\/appointments\/([^/]+)/);

    if (idMatch && idMatch[1] !== "new") {
      return {
        route,
        surface: "appointment",
        entityType: "appointment",
        entityId: idMatch[1],
        mode: "edit",
      };
    }

    if (pathname.includes("/new")) {
      return {
        route,
        surface: "appointment",
        entityType: "appointment",
        entityId: null,
        mode: "create",
      };
    }

    return {
      route,
      surface: "appointment",
      entityType: "appointment",
      entityId: null,
      mode: "list",
    };
  }

  if (pathname.includes("/dashboard/customers")) {
    const idMatch = pathname.match(/\/dashboard\/customers\/([^/]+)/);

    if (idMatch && idMatch[1] !== "new") {
      return {
        route,
        surface: "customer",
        entityType: "customer",
        entityId: idMatch[1],
        mode: "edit",
      };
    }

    if (pathname.includes("/new")) {
      return {
        route,
        surface: "customer",
        entityType: "customer",
        entityId: null,
        mode: "create",
      };
    }

    return {
      route,
      surface: "customer",
      entityType: "customer",
      entityId: null,
      mode: "list",
    };
  }

  if (pathname.includes("/dashboard/catalog")) {
    const entityMatch = pathname.match(/\/dashboard\/catalog\/[^/]+\/([^/]+)/);

    const entityId =
      entityMatch && entityMatch[1] !== "new" ? entityMatch[1] : null;

    if (pathname.includes("/new")) {
      return {
        route,
        surface: "catalog",
        entityType: "catalog",
        entityId: null,
        mode: "create",
      };
    }

    if (entityId) {
      return {
        route,
        surface: "catalog",
        entityType: "catalog",
        entityId,
        mode: "edit",
      };
    }

    return {
      route,
      surface: "catalog",
      entityType: "catalog",
      entityId: null,
      mode: "list",
    };
  }

  if (pathname.includes("/dashboard/pages/headers")) {
    const idMatch = pathname.match(/\/dashboard\/pages\/headers\/([^/]+)/);

    if (idMatch && idMatch[1] !== "new") {
      return {
        route,
        surface: "page-header",
        entityType: "page-header",
        entityId: idMatch[1],
        mode: "edit",
      };
    }

    if (pathname.includes("/new")) {
      return {
        route,
        surface: "page-header",
        entityType: "page-header",
        entityId: null,
        mode: "create",
      };
    }

    return {
      route,
      surface: "page-header",
      entityType: "page-header",
      entityId: null,
      mode: "list",
    };
  }

  return {
    route,
    surface: "dashboard",
    entityType: null,
    entityId: null,
    mode: "other",
  };
}

export function appendAvoTextSegment(
  segments: AiChatStreamSegment[],
  text: string,
): AiChatStreamSegment[] {
  if (!text) return segments;

  const last = segments[segments.length - 1];

  if (last?.type === "text") {
    return [
      ...segments.slice(0, -1),
      { type: "text", text: `${last.text}${text}` },
    ];
  }

  return [...segments, { type: "text", text }];
}

export function appendAvoProgressStep(
  segments: AiChatStreamSegment[],
  label: string,
): AiChatStreamSegment[] {
  const trimmed = label.trim();
  if (!trimmed) return segments;

  const last = segments[segments.length - 1];

  if (last?.type === "steps") {
    if (last.steps.includes(trimmed)) return segments;

    return [
      ...segments.slice(0, -1),
      { type: "steps", steps: [...last.steps, trimmed] },
    ];
  }

  return [...segments, { type: "steps", steps: [trimmed] }];
}
