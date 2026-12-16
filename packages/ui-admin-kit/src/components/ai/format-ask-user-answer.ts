import { decodeAiAnswerValue, encodeAiAnswerValue } from "@hacado/types/ai";
import { DateTime } from "luxon";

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

function decodePart(
  text: string,
  timeZone: string,
  locale?: string,
): AskUserDisplayPart | null {
  const answer = decodeAiAnswerValue(text);
  if (!answer) return null;

  const formatted = formatIsoValue(answer.value, timeZone, locale);
  if (formatted) return { type: "text", text: formatted };
  if (answer.label && answer.label !== answer.value) {
    return { type: "labeled", label: answer.label, value: answer.value };
  }

  return { type: "text", text: answer.value };
}

/** Only UI-marked answers receive structured formatting; typed text stays literal. */
export function parseUserFacingAiAnswer(
  text: string,
  timeZone: string,
  locale?: string,
): AskUserDisplayPart[] {
  const direct = decodePart(text, timeZone, locale);
  if (direct) return [direct];

  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const values = Object.values(parsed);
      const parts = values.map((value) =>
        typeof value === "string" ? decodePart(value, timeZone, locale) : null,
      );

      if (parts.length && parts.every((part) => part !== null)) {
        return parts as AskUserDisplayPart[];
      }
    }
  } catch {
    /* Ordinary chat text is not JSON. */
  }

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

  return encodeAiAnswerValue(
    trimmedValue,
    trimmedLabel && trimmedLabel !== trimmedValue ? trimmedLabel : undefined,
  );
}

/** Preserve field values and labels using the same protocol as option buttons. */
export function formatStructuredAiAnswer(
  values: Record<string, string>,
  labels: Record<string, string>,
): string {
  const entries = Object.entries(values).filter(([, value]) => value.trim());
  if (entries.length === 1) {
    const [name, value] = entries[0]!;
    return formatLabeledAskUserValue(value, labels[name]);
  }

  return JSON.stringify(
    Object.fromEntries(
      entries.map(([name, value]) => [
        name,
        formatLabeledAskUserValue(value, labels[name]),
      ]),
    ),
  );
}
