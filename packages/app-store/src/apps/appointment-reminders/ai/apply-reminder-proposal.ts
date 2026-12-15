import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { isValidObjectId } from "@hacado/types/utils";
import type { UseFormReturn } from "react-hook-form";
import type { AppointmentReminderUpdateModel } from "../models";
import { DeleteAppointmentRemindersActionType } from "../models";
import type { AppointmentReminderAiProposal } from "./schema";

type ReminderForm = UseFormReturn<AppointmentReminderUpdateModel>;

function isAvoProposal(
  proposal: AvoProposal | AppointmentReminderAiProposal,
): proposal is AvoProposal {
  return "kind" in proposal && "payload" in proposal;
}

function asReminderFields(
  proposal: AvoProposal | AppointmentReminderAiProposal,
): Partial<AppointmentReminderAiProposal> {
  if (!isAvoProposal(proposal)) return proposal;

  const payload = proposal.payload;
  if (!payload || typeof payload !== "object") return {};

  const record = payload as Record<string, unknown>;
  if (record.action === DeleteAppointmentRemindersActionType) return {};

  const reminder = record.appointmentReminder ?? record.update;
  if (reminder && typeof reminder === "object" && !Array.isArray(reminder)) {
    return reminder as Partial<AppointmentReminderAiProposal>;
  }

  return record as Partial<AppointmentReminderAiProposal>;
}

function setField(form: ReminderForm, name: string, value: unknown) {
  form.setValue(name as never, value as never, {
    shouldDirty: true,
    shouldValidate: true,
  });
}

export function applyAppointmentReminderProposalToForm(
  form: ReminderForm,
  proposal: AvoProposal | AppointmentReminderAiProposal,
) {
  const fields = asReminderFields(proposal);

  if (typeof fields.name === "string") setField(form, "name", fields.name);
  if (fields.type) setField(form, "type", fields.type);
  if (typeof fields.weeks === "number") setField(form, "weeks", fields.weeks);
  if (typeof fields.days === "number") setField(form, "days", fields.days);
  if (typeof fields.hours === "number") setField(form, "hours", fields.hours);
  if (typeof fields.minutes === "number") {
    setField(form, "minutes", fields.minutes);
  }

  if (fields.time) setField(form, "time", fields.time);
  if (fields.appointmentCount) {
    setField(form, "appointmentCount", fields.appointmentCount);
  }

  if (typeof fields.emailEnabled === "boolean") {
    setField(form, "emailEnabled", fields.emailEnabled);
  }

  if (typeof fields.textEnabled === "boolean") {
    setField(form, "textEnabled", fields.textEnabled);
  }

  if (fields.emailTemplateId && isValidObjectId(fields.emailTemplateId)) {
    setField(form, "emailTemplateId", fields.emailTemplateId);
  }

  if (fields.textTemplateId && isValidObjectId(fields.textTemplateId)) {
    setField(form, "textTemplateId", fields.textTemplateId);
  }
}

export function applyAppointmentReminderAvoFormFill(
  form: ReminderForm,
  proposal: AvoProposal,
) {
  applyAppointmentReminderProposalToForm(form, proposal);
}
