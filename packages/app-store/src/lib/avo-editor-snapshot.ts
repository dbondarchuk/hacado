import { deepEqual } from "@hacado/utils/deep-equal";

/** Compare the saved proposal target with the current editor's JSON state. */
export function matchesAvoEditorSnapshot(
  action: Record<string, unknown>,
  expected: { appId: string; surface: string; snapshot: unknown },
) {
  if (action.appId !== expected.appId || action.surface !== expected.surface) {
    return false;
  }

  try {
    return deepEqual(
      action.snapshot,
      JSON.parse(JSON.stringify(expected.snapshot)),
    );
  } catch {
    return false;
  }
}
