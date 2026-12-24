import type {
  BuilderDocumentSettings,
  BuilderKind,
} from "@hacado/ai-builder-core/client";

export function builderActionMatches(
  action: Record<string, unknown>,
  current: {
    builder: BuilderKind;
    documentId?: string;
    documentRevision: string;
    documentSettings?: BuilderDocumentSettings;
  },
) {
  return (
    action.builder === current.builder &&
    (action.documentId ?? null) === (current.documentId ?? null) &&
    action.documentRevision === current.documentRevision &&
    JSON.stringify(action.documentSettings ?? null) ===
      JSON.stringify(current.documentSettings ?? null)
  );
}
