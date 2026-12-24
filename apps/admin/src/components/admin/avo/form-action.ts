import type { AvoContext } from "@hacado/ai-avo/contracts";
import { deepEqual } from "@hacado/utils/deep-equal";

export function formActionMatches(
  expected: Record<string, unknown>,
  current: AvoContext,
  proposedEntity: unknown,
): boolean {
  if (
    typeof proposedEntity === "string" &&
    current.entityType &&
    proposedEntity !== current.entityType
  ) {
    return false;
  }

  return (
    current.surface === expected.surface &&
    (current.entityType ?? null) === expected.entityType &&
    (current.entityId ?? null) === expected.entityId &&
    current.mode === expected.mode &&
    deepEqual(
      JSON.parse(JSON.stringify(current.summary ?? null)),
      expected.summary ?? null,
    )
  );
}
