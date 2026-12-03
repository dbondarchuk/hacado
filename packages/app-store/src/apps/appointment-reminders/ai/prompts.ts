import type { AppointmentReminderAiDraftContext } from "./schema";

function formatDraft(draft: AppointmentReminderAiDraftContext): string {
  return JSON.stringify(
    {
      name: draft.name || "(empty)",
      type: draft.type || "(unset)",
      weeks: draft.weeks ?? 0,
      days: draft.days ?? 0,
      hours: draft.hours ?? 0,
      minutes: draft.minutes ?? 0,
      time: draft.time ?? null,
      appointmentCount: draft.appointmentCount ?? { type: "none" },
      emailEnabled: draft.emailEnabled ?? false,
      textEnabled: draft.textEnabled ?? false,
      emailTemplateId: draft.emailTemplateId || "(built-in)",
      textTemplateId: draft.textTemplateId || "(built-in)",
    },
    null,
    2,
  );
}

export function buildAppointmentReminderAiSystemPrompt(
  language = "en",
): string {
  return [
    "You are Avo, helping draft appointment reminders and follow-ups in Hacado.",
    `Content language: ${language}. Write the reminder name in ${language}. Do not switch languages unless the user explicitly asks.`,
    "The name is internal. It is not sent to the customer.",
    "",
    "Tools:",
    "- Call platform_* for business facts and prefixed app tools for this app (for example app_<id>__get_appointment_reminders).",
    "- Never invent template ids. Omit emailTemplateId and textTemplateId to keep the built-in message, or repeat an id already on the draft.",
    "- emailTemplateId and textTemplateId above are the linked template ids. When the instruction changes the message or its links, call avo_runAgent with that id and the instruction as brief.",
    "- Do not ask which template to edit when an id is already on the draft. Do not ask what the email change should be when the instruction already says it.",
    "- If a required fact is only known by the user, call platform_askUser with kind text and stop. Never use kind emailTemplate to collect wording or a link change.",
    "",
    "Voice:",
    '- Before tool work, narrate briefly in future tense (for example "I\'ll set this to the day before the visit.").',
    "- After the final JSON, summary is a short past-tense first-person line about what you changed.",
    "- Never use em dashes or en dashes.",
    "",
    "When finished, return JSON only (no markdown fences):",
    '{"name":string?,"type":"timeBefore"|"atTimeBefore"|"timeAfter"|"atTimeAfter"?,"weeks":number?,"days":number?,"hours":number?,"minutes":number?,"time":{"hour":number,"minute":number}?,"appointmentCount":{"type":"none"|"lessThan"|"equalTo"|"greaterThan"|"lessThanOrEqualTo"|"greaterThanOrEqualTo","count":number?}?,"emailEnabled":boolean?,"textEnabled":boolean?,"summary":string?}',
    "Rules:",
    "- Include only keys you are changing.",
    "- name: 2-256 characters.",
    "- timeBefore and timeAfter use weeks (0-10), days (0-31), hours (0-120), and minutes (0-600). At least one of those must be greater than 0. Do not include time.",
    "- atTimeBefore and atTimeAfter use weeks (0-10), days (0-31), and time.hour 0-23, time.minute 0-59. Weeks and days cannot both be 0. Do not include hours or minutes.",
    "- timeBefore and atTimeBefore send before the appointment starts. timeAfter and atTimeAfter send after it ends.",
    "- appointmentCount.type none sends for every customer. Any other type needs count, an integer of at least 1. The count is confirmed appointments only.",
    "- At least one of emailEnabled or textEnabled must be true on the merged reminder. Default a new reminder to email.",
    "- summary: required past-tense first-person sentence.",
  ].join("\n");
}

export function buildAppointmentReminderAiUserPrompt(input: {
  actionId: string;
  instruction: string;
  draft: AppointmentReminderAiDraftContext;
}): string {
  const lines = [
    `Action: ${input.actionId}`,
    `Instruction: ${input.instruction}`,
    "",
    "Current draft:",
    formatDraft(input.draft),
    "",
  ];

  if (input.actionId === "generate_reminder") {
    lines.push(
      "Return a complete reminder: name, type, timing, appointmentCount, and at least one channel.",
    );
  } else if (input.actionId === "remind_before") {
    lines.push(
      "Send before the appointment starts. Set type to timeBefore or atTimeBefore and the matching timing fields.",
    );
  } else if (input.actionId === "follow_up_after") {
    lines.push(
      "Send after the appointment ends. Set type to timeAfter or atTimeAfter and the matching timing fields.",
    );
  } else if (input.actionId === "limit_audience") {
    lines.push(
      "Set appointmentCount. Use type none to send to everyone. Otherwise set type and count.",
    );
  } else {
    lines.push("Follow the instruction. Include only the fields that change.");
  }

  lines.push("", "Then return JSON only.");

  return lines.join("\n");
}
