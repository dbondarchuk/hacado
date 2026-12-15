import type { AskUserRequest } from "@hacado/types/ai";

import {
  AVO_SSE_DELTA,
  AVO_SSE_PROGRESS,
  type AvoProgressPayload,
} from "./events";

/** Platform specialist ids known to Avo (not app-specific). */
export const PLATFORM_AGENT_IDS = [
  "platform:page",
  "platform:footer",
  "platform:header",
  "platform:email",
  "platform:text-message",
  "platform:site-look",
] as const;

export type PlatformAgentId = (typeof PLATFORM_AGENT_IDS)[number];

export type AvoAgentListItem = {
  id: string;
  label: string;
  description: string;
  source: "platform" | "app";
  appId?: string;
  appName?: string;
  inputSchema?: Record<string, unknown>;
};

export type AvoAgentRunInput = {
  agentId: string;
  brief?: string;
  input?: Record<string, unknown>;
  signal?: AbortSignal;
  onEvent?: (event: string, data: unknown) => void;
  language?: string;
};

export type AvoAgentRunResult =
  | {
      status: "completed";
      summary?: string;
      editHref?: string;
      id?: string;
      title?: string;
      data?: Record<string, unknown>;
    }
  | {
      status: "waiting_for_user";
      askUser: AskUserRequest;
      text?: string;
    }
  | { status: "error"; message: string };

export type AvoAgentToolDeps = {
  listAgents: () => Promise<AvoAgentListItem[]>;
  runAgent: (input: AvoAgentRunInput) => Promise<AvoAgentRunResult>;
};

export function isPlatformAgentId(agentId: string): agentId is PlatformAgentId {
  return (PLATFORM_AGENT_IDS as readonly string[]).includes(agentId);
}

export function parseAppAgentId(
  agentId: string,
): { appId: string; localAgentId: string } | null {
  if (!agentId.startsWith("app:")) return null;

  const rest = agentId.slice("app:".length);
  const sep = rest.indexOf(":");

  if (sep <= 0 || sep >= rest.length - 1) return null;

  return {
    appId: rest.slice(0, sep),
    localAgentId: rest.slice(sep + 1),
  };
}

export function formatAppAgentId(appId: string, localAgentId: string): string {
  return `app:${appId}:${localAgentId}`;
}

function isProgressEventName(event: string): boolean {
  return (
    event === AVO_SSE_PROGRESS ||
    event === "progress" ||
    event.endsWith(".progress")
  );
}

function isDeltaEventName(event: string): boolean {
  return (
    event === AVO_SSE_DELTA || event === "delta" || event.endsWith(".delta")
  );
}

function asProgressLabel(data: Record<string, unknown>): string {
  if (typeof data.label === "string" && data.label.trim()) {
    return data.label.trim();
  }

  if (typeof data.phase === "string" && data.phase.trim()) {
    return data.phase.trim();
  }

  return "Working…";
}

/**
 * Map nested specialist emit(event, data) onto Avo SSE progress/delta so the
 * dashboard chat UI shows live steps while avo_runAgent is running.
 */
export function forwardSpecialistAgentEvent(
  onEvent: ((event: string, data: unknown) => void) | undefined,
  event: string,
  data: unknown,
): void {
  if (!onEvent) return;

  if (event === "avo.media") {
    onEvent("avo.media", data);
    return;
  }

  if (isProgressEventName(event)) {
    const payload =
      data && typeof data === "object" ? (data as Record<string, unknown>) : {};

    const stepPhase =
      payload.stepPhase === "done" || payload.stepPhase === "start"
        ? payload.stepPhase
        : "start";

    const phase =
      payload.phase === "preparing" ||
      payload.phase === "thinking" ||
      payload.phase === "tool" ||
      payload.phase === "parsing" ||
      payload.phase === "scope" ||
      payload.phase === "agent"
        ? payload.phase
        : "agent";

    const next: AvoProgressPayload = {
      phase,
      label: asProgressLabel(payload),
      stepPhase,
      ...(typeof payload.tool === "string" ? { tool: payload.tool } : {}),
      ...(typeof payload.labelKey === "string"
        ? { labelKey: payload.labelKey as AvoProgressPayload["labelKey"] }
        : {}),
    };

    onEvent(AVO_SSE_PROGRESS, next);
    return;
  }

  if (isDeltaEventName(event)) {
    const text =
      data && typeof data === "object" && "text" in data
        ? String((data as { text: unknown }).text ?? "")
        : "";

    if (text) {
      onEvent(AVO_SSE_DELTA, { text });
    }
  }
}
