import type { InsightPreparation } from "@hacado/types/avo-insights";

/** Changes only when a saved app material visible in the review changes. */
export function emailPreviewRevision(preparations: InsightPreparation[]) {
  return JSON.stringify(
    preparations
      .filter(
        (item) =>
          item.asset.startsWith("app:") &&
          item.status === "ready" &&
          item.result?.id,
      )
      .map((item) => [item._id, item.revision, item.result?.id, item.updatedAt])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  );
}
