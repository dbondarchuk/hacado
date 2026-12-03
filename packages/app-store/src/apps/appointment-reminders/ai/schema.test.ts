import assert from "node:assert/strict";
import test from "node:test";
import { appointmentReminderSchema } from "../models";
import {
  formatAppointmentReminderSchemaIssues,
  parseAppointmentReminderAiProposalText,
  validateMergedAppointmentReminder,
} from "./schema";

test("parseAppointmentReminderAiProposalText reads fenced JSON", () => {
  const proposal = parseAppointmentReminderAiProposalText(
    [
      "```json",
      JSON.stringify({
        name: "Reminder 1 day before",
        type: "timeBefore",
        days: 1,
        summary: "I set a one-day reminder.",
      }),
      "```",
    ].join("\n"),
  );

  assert.equal(proposal.name, "Reminder 1 day before");
  assert.equal(proposal.type, "timeBefore");
  assert.equal(proposal.days, 1);
});

test("parseAppointmentReminderAiProposalText rejects text without JSON", () => {
  assert.throws(
    () => parseAppointmentReminderAiProposalText("no json here"),
    /appointment_reminders_ai_invalid_json/,
  );
});

test("validateMergedAppointmentReminder accepts a one-day email reminder", () => {
  const result = validateMergedAppointmentReminder(
    {},
    {
      name: "Reminder 1 day before",
      type: "timeBefore",
      days: 1,
      hours: 0,
      minutes: 0,
      weeks: 0,
      emailEnabled: true,
      textEnabled: false,
      appointmentCount: { type: "none" },
      summary: "I drafted a one-day reminder.",
    },
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.reminder.name, "Reminder 1 day before");
    assert.equal(result.reminder.type, "timeBefore");
  }
});

test("validateMergedAppointmentReminder keeps the draft timing when only the name changes", () => {
  const result = validateMergedAppointmentReminder(
    {
      name: "Reminder",
      type: "timeBefore",
      days: 1,
      hours: 0,
      minutes: 0,
      weeks: 0,
      emailEnabled: true,
      appointmentCount: { type: "none" },
    },
    { name: "Day-before reminder" },
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.reminder.name, "Day-before reminder");
    assert.equal(result.reminder.type, "timeBefore");
  }
});

test("appointmentReminderSchema rejects a before reminder with no offset", () => {
  const parsed = appointmentReminderSchema.safeParse({
    name: "Empty reminder",
    type: "timeBefore",
    weeks: 0,
    days: 0,
    hours: 0,
    minutes: 0,
    emailEnabled: true,
    appointmentCount: { type: "none" },
  });

  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.match(
      formatAppointmentReminderSchemaIssues(parsed.error),
      /minutes/,
    );
  }
});

test("appointmentReminderSchema rejects a reminder with no channel", () => {
  const parsed = appointmentReminderSchema.safeParse({
    name: "No channel",
    type: "timeBefore",
    days: 1,
    emailEnabled: false,
    textEnabled: false,
    appointmentCount: { type: "none" },
  });

  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.match(
      formatAppointmentReminderSchemaIssues(parsed.error),
      /emailEnabled/,
    );
  }
});
