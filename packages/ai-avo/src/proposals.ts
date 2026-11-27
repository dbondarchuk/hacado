import type { AvoProposal } from "./types";

/** Soft overflow past shift edge allowed for slot suggestions (minutes). */
export const MAX_SOFT_OVERFLOW_MINUTES = 30;

const AVO_PROPOSAL_KINDS = new Set<AvoProposal["kind"]>([
  "appointment",
  "customer",
  "catalog",
  "generic",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isAvoProposal(value: unknown): value is AvoProposal {
  if (!isRecord(value)) return false;

  const kind = value.kind;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const title = typeof value.title === "string" ? value.title.trim() : "";

  if (!id || !title) return false;
  if (
    typeof kind !== "string" ||
    !AVO_PROPOSAL_KINDS.has(kind as AvoProposal["kind"])
  ) {
    return false;
  }

  if (!isRecord(value.payload)) return false;

  return true;
}

export function parseAvoProposal(value: unknown): AvoProposal | null {
  return isAvoProposal(value) ? value : null;
}

export function extractProposalsFromToolResult(result: unknown): AvoProposal[] {
  if (!isRecord(result)) return [];

  const collected: AvoProposal[] = [];

  const single = parseAvoProposal(result.proposal);
  if (single) collected.push(single);

  if (Array.isArray(result.proposals)) {
    for (const item of result.proposals) {
      const proposal = parseAvoProposal(item);
      if (proposal) collected.push(proposal);
    }
  }

  return collected;
}

export function mergeProposalsUnique(
  existing: AvoProposal[],
  next: AvoProposal[],
): AvoProposal[] {
  const seen = new Set(existing.map((proposal) => proposal.id));
  const merged = [...existing];

  for (const proposal of next) {
    if (seen.has(proposal.id)) continue;

    seen.add(proposal.id);
    merged.push(proposal);
  }

  return merged;
}
