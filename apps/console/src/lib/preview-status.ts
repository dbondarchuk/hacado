import { deepEqual } from "@hacado/utils/deep-equal";
import {
  prospectSite,
  type Prospect,
  type ProspectDemo,
  type ProspectService,
} from "./types";

function normalize(value: unknown): unknown {
  if (value == null || value === "") return undefined;

  if (Array.isArray(value)) {
    const items = value.map(normalize).filter((item) => item !== undefined);
    return items.length ? items : undefined;
  }

  if (typeof value !== "object") return value;

  const entries = Object.entries(value).flatMap(([key, child]) => {
    if (key === "demoPayment") return [];

    const result = normalize(child);
    return result === undefined ? [] : [[key, result]];
  });

  return entries.length ? Object.fromEntries(entries) : undefined;
}

export function previewStatus(
  demo: Pick<ProspectDemo, "settings" | "draft" | "pendingImageChanges">,
  prospect: Prospect,
  services: ProspectService[],
): "not-generated" | "outdated" | "current" {
  if (!demo.draft) return "not-generated";

  const current = prospectSite(prospect, services);
  return demo.pendingImageChanges ||
    !deepEqual(
      normalize({ prospect: current, settings: demo.settings }),
      normalize({
        prospect: demo.draft.prospect,
        settings: demo.draft.settings,
      }),
    )
    ? "outdated"
    : "current";
}

export function hasUnpublishedDraft(
  demo: Pick<ProspectDemo, "active" | "settings" | "draft" | "published">,
): boolean {
  if (!demo.active || !demo.draft || !demo.published) return false;

  const { demoPayment: _previousPayment, ...settings } = demo.draft.settings;
  return !deepEqual(
    {
      ...demo.draft,
      settings: {
        ...settings,
        ...(demo.settings.demoPayment
          ? { demoPayment: demo.settings.demoPayment }
          : {}),
      },
    },
    demo.published,
  );
}
