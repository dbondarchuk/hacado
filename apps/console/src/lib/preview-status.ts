import { deepEqual } from "@hacado/utils/deep-equal";
import type { ProspectDemo } from "./types";

/** Ignore empty optional fields and object key order when comparing saved briefs. */
function normalize(value: unknown): unknown {
  if (value == null || value === "") return undefined;

  if (Array.isArray(value)) {
    const items = value.map(normalize).filter((item) => item !== undefined);
    return items.length ? items : undefined;
  }

  if (typeof value !== "object") return value;

  const entries = Object.entries(value).flatMap(([key, child]) => {
    if (key === "demoPayment") return [];

    const normalized = normalize(child);
    return normalized === undefined ? [] : [[key, normalized]];
  });

  return entries.length ? Object.fromEntries(entries) : undefined;
}

export function previewStatus(
  demo: Pick<ProspectDemo, "brief" | "draft" | "pendingImageChanges">,
): "not-generated" | "outdated" | "current" {
  if (!demo.draft?.brief) return "not-generated";

  return demo.pendingImageChanges ||
    !deepEqual(normalize(demo.brief), normalize(demo.draft.brief))
    ? "outdated"
    : "current";
}

/** Payment is read from the current brief in previews and when publishing. */
export function hasUnpublishedDraft(
  demo: Pick<ProspectDemo, "active" | "brief" | "draft" | "published">,
): boolean {
  if (!demo.active || !demo.draft?.brief || !demo.published) return false;

  const { demoPayment: _previousPayment, ...brief } = demo.draft.brief;
  const preview = {
    ...demo.draft,
    brief: {
      ...brief,
      ...(demo.brief.demoPayment
        ? { demoPayment: demo.brief.demoPayment }
        : {}),
    },
  };

  return !deepEqual(preview, demo.published);
}
