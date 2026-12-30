import type { AIToolRoutingPreference } from "@hacado/ai-tools";

import {
  extractProposalsFromToolResult,
  mergeProposalsUnique,
  parseAvoProposal,
} from "./proposals";
import type { AvoContext, AvoProposal } from "./types";

const PROPOSAL_PRIMARY_SURFACE: Record<AvoProposal["kind"], string> = {
  appointment: "appointment",
  customer: "customer",
  catalog: "catalog",
  generic: "generic",
};

export function buildEditorHandoffPrompt(
  preferences: AIToolRoutingPreference[] = [],
): string {
  const lines = [
    "Other parts of Hacado:",
    "- Patch only the open draft, using the JSON shape above.",
    "- If the request cannot be expressed as a patch of that draft, call the installed propose_* tool that owns the work. Pass the open record id and name when that tool accepts them.",
    "- If it belongs to another specialist, call avo_listAgents, then avo_runAgent with that agent id, the existing artifact id, and the user instruction as brief. One specialist can run another.",
    "- Do not platform_askUser to collect that instruction again, and do not use input kind emailTemplate for a wording or link change. emailTemplate only picks a saved template when none is linked yet.",
    "- Do not say this draft cannot do it, or that editing is unavailable.",
    "- After that tool or agent returns, reply with one short past-tense sentence about what you prepared. Omit the draft JSON when the draft itself does not change.",
    "- Spoken narration is sentences only. Never put JSON, code fences, or draft fields in narration. JSON is the editor payload, not chat text.",
  ];

  if (preferences.length) {
    lines.push(
      "",
      "Installed tool preferences (follow higher priority first when the request matches):",
      ...preferences.map(
        (entry) =>
          `- [priority ${entry.priority}] ${entry.tool}: ${entry.routingHint}`,
      ),
    );
  }

  return lines.join("\n");
}

export function withEditorHandoff(input: {
  system: string;
  user: string;
  preferences?: AIToolRoutingPreference[];
  recordId?: string;
  recordName?: string;
}): { system: string; user: string } {
  const id = input.recordId?.trim() || "(unsaved)";
  const name = input.recordName?.trim() || "(empty)";

  return {
    system: [
      input.system,
      buildEditorHandoffPrompt(input.preferences ?? []),
    ].join("\n\n"),
    user: [
      input.user,
      `Open record id: ${id}`,
      `Open record name: ${name}`,
    ].join("\n"),
  };
}

export function absorbEditorToolProposals(
  existing: AvoProposal[],
  toolResult: unknown,
): AvoProposal[] {
  return mergeProposalsUnique(
    existing,
    extractProposalsFromToolResult(toolResult),
  );
}

export function textIncludesDraftJson(text: string | undefined): boolean {
  const trimmed = text?.trim() ?? "";
  if (!trimmed) return false;

  return trimmed.includes("{") || trimmed.includes("```");
}

export function editorHandoffSummary(text: string | undefined): string {
  const trimmed = text?.trim() ?? "";
  if (!trimmed || textIncludesDraftJson(trimmed)) {
    return "I prepared that in the part of Hacado that owns it.";
  }

  return trimmed.slice(0, 500);
}

export function completedAgentSummary(
  toolName: string,
  toolResult: unknown,
): string | undefined {
  if (
    toolName !== "avo_runAgent" ||
    !toolResult ||
    typeof toolResult !== "object"
  ) {
    return undefined;
  }

  const result = toolResult as { status?: unknown; summary?: unknown };
  if (result.status !== "completed") return undefined;

  return typeof result.summary === "string" && result.summary.trim()
    ? result.summary.trim()
    : "Updated that in the specialist that owns it.";
}

export function editorHandoffIfNoDraft(input: {
  text: string | undefined;
  proposals: AvoProposal[];
  agentSummary?: string;
}): { summary: string; relatedProposals: AvoProposal[] } | null {
  if (textIncludesDraftJson(input.text)) return null;
  if (!input.proposals.length && !input.agentSummary) return null;

  const spoken = input.text?.trim() ?? "";
  const refused = /couldn'?t|not available/i.test(spoken);

  return {
    summary:
      input.agentSummary && (!spoken || refused)
        ? input.agentSummary
        : editorHandoffSummary(input.text),
    relatedProposals: input.proposals,
  };
}

export function readRelatedProposals(
  value: unknown,
): AvoProposal[] | undefined {
  if (!value || typeof value !== "object") return undefined;

  const raw = (value as { relatedProposals?: unknown }).relatedProposals;
  if (!Array.isArray(raw)) return undefined;

  const proposals = raw.flatMap((item) => {
    const proposal = parseAvoProposal(item);
    return proposal ? [proposal] : [];
  });

  return proposals.length ? proposals : undefined;
}

export function editorDraftWasPatched(proposal: object | undefined): boolean {
  if (!proposal) return false;

  return Object.entries(proposal).some(
    ([key, value]) => key !== "summary" && value !== undefined,
  );
}

/**
 * Form-fill only when the proposal is for the object this editor has open.
 * A generic proposal whose payload.app names a different app is saved instead.
 */
export function proposalFillsOpenEditor(
  context: Pick<AvoContext, "mode" | "surface">,
  proposal: AvoProposal,
  editorSurfaces: ReadonlySet<string>,
): boolean {
  if (context.mode !== "create" && context.mode !== "edit") return false;

  if (context.surface === PROPOSAL_PRIMARY_SURFACE[proposal.kind]) return true;

  if (!editorSurfaces.has(context.surface)) return false;

  if (proposal.kind !== "generic") return false;

  const app = proposal.payload.app;
  if (typeof app === "string" && app.trim() && app.trim() !== context.surface) {
    return false;
  }

  return true;
}
