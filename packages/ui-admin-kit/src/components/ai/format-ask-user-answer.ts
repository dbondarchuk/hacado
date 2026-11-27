import { DateTime } from "luxon";

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;
const LABELED_VALUE_RE = /^(.+?)\s*[—–-]\s*(.+)$/u;

export type AskUserDisplayPart =
  | { type: "text"; text: string }
  | { type: "labeled"; label: string; value: string };

function formatIsoValue(
  value: string,
  timeZone: string,
  locale?: string,
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const dateOnly = DateTime.fromISO(trimmed, { zone: timeZone });
    if (!dateOnly.isValid) return null;

    return dateOnly.toLocaleString(DateTime.DATE_MED_WITH_WEEKDAY, {
      locale,
    });
  }

  const parsed = DateTime.fromISO(trimmed, { setZone: true });
  if (!parsed.isValid) return null;

  // Require a real datetime-ish ISO so plain numbers don't match.
  if (!trimmed.includes("T") && !/[+-]\d{2}:\d{2}$/.test(trimmed)) {
    return null;
  }

  return parsed
    .setZone(timeZone)
    .toLocaleString(DateTime.DATETIME_MED_WITH_WEEKDAY, { locale });
}

function splitLabeledValue(
  text: string,
): { label: string; value: string } | null {
  const match = text.trim().match(LABELED_VALUE_RE);
  if (!match?.[1] || !match[2]) return null;

  return { label: match[1].trim(), value: match[2].trim() };
}

function looksLikeEntityId(value: string): boolean {
  return OBJECT_ID_RE.test(value.trim());
}

function partFromLabeledValue(
  text: string,
  timeZone: string,
  locale?: string,
): AskUserDisplayPart | null {
  const labeled = splitLabeledValue(text);
  if (!labeled) return null;

  const formattedValue = formatIsoValue(labeled.value, timeZone, locale);

  if (formattedValue) {
    return { type: "text", text: formattedValue };
  }

  if (looksLikeEntityId(labeled.value) || labeled.label !== labeled.value) {
    return {
      type: "labeled",
      label: labeled.label,
      value: labeled.value,
    };
  }

  return null;
}

function partsFromJson(
  text: string,
  timeZone: string,
  locale?: string,
): AskUserDisplayPart[] | null {
  if (!text.startsWith("{")) return null;

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const entries = Object.entries(parsed).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    );

    if (!entries.length) return null;

    return entries.map(([, value]) => {
      const labeled = partFromLabeledValue(value, timeZone, locale);

      if (labeled) return labeled;

      const formatted = formatIsoValue(value, timeZone, locale);

      return { type: "text", text: formatted ?? value };
    });
  } catch {
    return null;
  }
}

/** Structured display parts for chat bubbles (name + muted id when present). */
export function parseUserFacingAiAnswer(
  text: string,
  timeZone: string,
  locale?: string,
): AskUserDisplayPart[] {
  const trimmed = text.trim();
  if (!trimmed) return [{ type: "text", text }];

  const fromJson = partsFromJson(trimmed, timeZone, locale);
  if (fromJson?.length) return fromJson;

  const lines = trimmed
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length >= 2) {
    const last = lines[lines.length - 1]!;
    const lastFormatted = formatIsoValue(last, timeZone, locale);

    if (lastFormatted) {
      const head = lines.slice(0, -1).join(" ").trim();
      const headLabeled = partFromLabeledValue(head, timeZone, locale);

      if (headLabeled?.type === "labeled") {
        return [{ type: "text", text: lastFormatted }];
      }

      const labeled = head.match(LABELED_VALUE_RE);

      if (labeled?.[2]) {
        const labeledValue = formatIsoValue(labeled[2], timeZone, locale);
        if (labeledValue) {
          return [{ type: "text", text: labeledValue }];
        }
      }

      if (head && !formatIsoValue(head, timeZone, locale)) {
        return [{ type: "text", text: `${head} — ${lastFormatted}` }];
      }

      return [{ type: "text", text: lastFormatted }];
    }
  }

  const direct = formatIsoValue(trimmed, timeZone, locale);
  if (direct) return [{ type: "text", text: direct }];

  const labeled = partFromLabeledValue(trimmed, timeZone, locale);
  if (labeled) return [labeled];

  return [{ type: "text", text }];
}

/**
 * Turn ask-user / confirmation answers that contain ISO date(time)s or
 * labeled entity ids into readable plain text (e.g. for clipboard).
 */
export function formatUserFacingAiAnswer(
  text: string,
  timeZone: string,
  locale?: string,
): string {
  const parts = parseUserFacingAiAnswer(text, timeZone, locale);

  return parts
    .map((part) =>
      part.type === "labeled" ? `${part.label} (${part.value})` : part.text,
    )
    .join(", ");
}

/** Encode a selector value with an optional human label for chat + model. */
export function formatLabeledAskUserValue(
  value: string,
  label?: string,
): string {
  const trimmedValue = value.trim();
  const trimmedLabel = label?.trim();

  if (!trimmedValue) return "";

  if (!trimmedLabel || trimmedLabel === trimmedValue) return trimmedValue;

  return `${trimmedLabel} - ${trimmedValue}`;
}
