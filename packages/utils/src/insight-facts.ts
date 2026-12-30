import type { AllKeys } from "@hacado/i18n";
import type {
  AvoInsightDetector,
  InsightCandidate,
  InsightCategory,
  InsightDetectorContext,
  InsightFact,
  InsightFactFormat,
  InsightNotifications,
} from "@hacado/types/avo-insights";
import type { SubscriptionFeature } from "@hacado/types/billing";

export function fact(
  value: string | number,
  label: AllKeys,
  format: InsightFactFormat = "text",
): InsightFact {
  return { value, label, format };
}

export function hiddenFact(value: string | number): InsightFact {
  return { value, isVisible: false };
}

/** Format ISO start times in the business time zone, using the viewer's locale. */
export function formatInsightTimeList(
  value: string,
  locale: string,
  timeZone: string,
): string | undefined {
  try {
    const values: unknown = JSON.parse(value);
    if (!Array.isArray(values) || !values.length) return undefined;

    const dates = values.map((item) =>
      typeof item === "string" ? new Date(item) : new Date(NaN),
    );

    if (dates.some((date) => Number.isNaN(+date))) return undefined;

    const formatter = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
    });

    return new Intl.ListFormat(locale, {
      style: "long",
      type: "conjunction",
    }).format(dates.map((date) => formatter.format(date)));
  } catch {
    return undefined;
  }
}

export function defineInsightDetector(input: {
  id: string;
  label: AllKeys;
  category: InsightCategory;
  cadence: AvoInsightDetector["cadence"];
  notifications: InsightNotifications;
  feature?: SubscriptionFeature;
  events: string[];
  validateAction?: AvoInsightDetector["validateAction"];
  detect: (
    context: InsightDetectorContext,
  ) => Promise<
    Array<
      Partial<InsightCandidate> &
        Pick<InsightCandidate, "occurrenceKey" | "facts">
    >
  >;
}): AvoInsightDetector {
  return {
    id: input.id,
    label: input.label,
    category: input.category,
    cadence: input.cadence,
    feature: input.feature,
    events: input.events,
    validateAction: input.validateAction,
    async detect(ctx) {
      return (await input.detect(ctx)).map((candidate) => ({
        detectorId: input.id,
        notifications: input.notifications,
        staleAfterMs:
          input.cadence === "interval"
            ? 3600000
            : input.cadence === "weekly"
              ? 8 * 86400000
              : 36 * 3600000,
        detectorLabel: input.label,
        category: input.category,
        feature: input.feature,
        priority: "normal",
        entityRefs: [],
        memberIds: [],
        appIds: [],
        permissions: [],
        actions: [],
        target: { type: "company" },
        materials: { email: { preferredAction: "create-template" } },
        expiresAt: new Date(
          +ctx.now + (input.cadence === "weekly" ? 8 : 2) * 86400000,
        ),
        ...candidate,
      }));
    },
  };
}
