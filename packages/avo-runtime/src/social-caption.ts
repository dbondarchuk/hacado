import { formatInsightTimeList } from "@hacado/utils/insight-facts";

const socialCaptionSystemPrompt = [
  "Write one Instagram-ready caption in the requested language, from the business speaking directly to its customers. Use a natural first-person voice such as 'we' and 'our', not a report about the business or advice to its owner.",
  "Make it lively and inviting with a short hook, useful details, and a natural call to action appropriate to the occasion. Use short paragraphs and, when appropriate, a few relevant emojis. Avoid repetitive wording and generic filler.",
  "Use only verified facts and the owner's brief. Do not invent prices, discounts, availability, benefits, dates, booking links, or other claims. Do not expose internal identifiers.",
  "Return only the caption, without a heading, quotation marks, commentary, or instructions to review, edit, or post it. Never invent a destination URL.",
].join(" ");

export function socialCaptionPrompt(detectorId: string): string {
  if (detectorId === "seasonal") {
    return [
      socialCaptionSystemPrompt,
      "Celebrate the specified holiday or occasion in a way that fits the business and speaks warmly to its customers. Make the occasion the focus, with a natural invitation to engage or book only where appropriate.",
      "Only mention gifts, gift cards, packages, promotions, special hours, or an event if the verified business context or owner's brief supports them. Do not invent an offer or imply the business is open on the holiday.",
    ].join(" ");
  }

  if (detectorId === "tomorrow" || detectorId === "upcoming-capacity") {
    return [
      socialCaptionSystemPrompt,
      "For this appointment availability, include the provided date and actual available start times exactly as given, laid out so customers can scan them easily. Do not replace the times with only a count, claim the slots are reserved, or invent additional times.",
      "Mention a service duration only when it is in owner's brief and in verified business context, no need for unnecessary duration mention. Express duration naturally in hours and minutes rather than as a large number of minutes",
      "Dates should be in human-like 'December 19, 2026' format, times should follow business locale. Don't use machine readable format like '2026-12-19'.",
      "Mention a team member only when it is multi-member business, no need for unnecessary team member mention. Include business name.",
    ].join(" ");
  }

  return socialCaptionSystemPrompt;
}

/** Convert a verified duration into localized, reader-friendly units for the caption. */
export function socialCaptionFacts(
  facts: Record<string, unknown>,
  language: string,
  timeZone = "UTC",
): Record<string, unknown> {
  let result = facts;
  if (typeof facts.availableTimes === "string") {
    const times = formatInsightTimeList(
      facts.availableTimes,
      language,
      timeZone,
    );

    if (times) result = { ...result, availableTimes: times };
  }

  const duration = facts.duration;
  if (
    typeof duration !== "number" ||
    !Number.isSafeInteger(duration) ||
    duration <= 0
  ) {
    return result;
  }

  const format = (locale: string) => {
    const hours = Math.floor(duration / 60);
    const minutes = duration % 60;
    const units = [
      hours &&
        new Intl.NumberFormat(locale, {
          style: "unit",
          unit: "hour",
          unitDisplay: "long",
        }).format(hours),
      minutes &&
        new Intl.NumberFormat(locale, {
          style: "unit",
          unit: "minute",
          unitDisplay: "long",
        }).format(minutes),
    ].filter((value): value is string => typeof value === "string");

    return new Intl.ListFormat(locale, {
      style: "long",
      type: "conjunction",
    }).format(units);
  };

  let formatted: string;
  try {
    formatted = format(language);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;

    formatted = format("en");
  }

  return { ...result, duration: formatted };
}
