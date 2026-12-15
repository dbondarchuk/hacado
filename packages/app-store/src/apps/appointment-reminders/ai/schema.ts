import type { AvoProposal } from "@hacado/ai-avo/contracts";
import type { AskUserRequest } from "@hacado/types/ai";
import { isValidObjectId } from "@hacado/types/utils";
import * as z from "zod";
import {
  appointmentReminderAppointmentCountType,
  appointmentReminderSchema,
  appointmentReminderTypes,
  type AppointmentReminderUpdateModel,
} from "../models";

const reminderTypes = appointmentReminderTypes;
const countTypes = appointmentReminderAppointmentCountType;

export const appointmentReminderAiProposalSchema = z.object({
  name: z.string().min(2).max(256).optional(),
  type: z.enum(reminderTypes).optional(),
  weeks: z.number().int().min(0).max(10).optional(),
  days: z.number().int().min(0).max(31).optional(),
  hours: z.number().int().min(0).max(120).optional(),
  minutes: z.number().int().min(0).max(600).optional(),
  time: z
    .object({
      hour: z.number().int().min(0).max(23),
      minute: z.number().int().min(0).max(59),
    })
    .optional(),
  appointmentCount: z
    .object({
      type: z.enum(countTypes),
      count: z.number().int().min(1).optional(),
    })
    .optional(),
  emailEnabled: z.boolean().optional(),
  textEnabled: z.boolean().optional(),
  emailTemplateId: z.string().optional(),
  textTemplateId: z.string().optional(),
  summary: z.string().max(500).optional(),
});

export type AppointmentReminderAiProposal = z.infer<
  typeof appointmentReminderAiProposalSchema
>;

export type AppointmentReminderAiDraftContext = {
  name?: string;
  type?: (typeof reminderTypes)[number];
  weeks?: number;
  days?: number;
  hours?: number;
  minutes?: number;
  time?: { hour: number; minute: number };
  appointmentCount?: {
    type: (typeof countTypes)[number];
    count?: number;
  };
  emailEnabled?: boolean;
  textEnabled?: boolean;
  emailTemplateId?: string;
  textTemplateId?: string;
};

export type AppointmentReminderAiRunResult =
  | {
      status: "completed";
      proposal: AppointmentReminderAiProposal;
      relatedProposals?: AvoProposal[];
    }
  | {
      status: "waiting_for_user";
      askUser: AskUserRequest;
      text?: string;
      relatedProposals?: AvoProposal[];
    };

function optionalId(value: unknown): string | undefined {
  return typeof value === "string" && isValidObjectId(value)
    ? value
    : undefined;
}

function numberOr(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function parseAppointmentReminderAiProposalText(
  text: string,
): AppointmentReminderAiProposal {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)```$/m.exec(trimmed);
  const raw = (fenced?.[1] ?? trimmed).trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) {
      throw new Error("appointment_reminders_ai_invalid_json");
    }

    parsed = JSON.parse(raw.slice(start, end + 1));
  }

  return appointmentReminderAiProposalSchema.parse(parsed);
}

export function normalizeAppointmentReminderAiProposal(
  value: unknown,
): AppointmentReminderAiProposal {
  return appointmentReminderAiProposalSchema.parse(value);
}

export function mergeAppointmentReminderAiProposal(
  draft: AppointmentReminderAiDraftContext,
  proposal: AppointmentReminderAiProposal,
) {
  const type = proposal.type ?? draft.type ?? "timeBefore";
  const emailTemplateId = optionalId(
    proposal.emailTemplateId ?? draft.emailTemplateId,
  );

  const textTemplateId = optionalId(
    proposal.textTemplateId ?? draft.textTemplateId,
  );

  const shared = {
    name: proposal.name ?? draft.name ?? "",
    type,
    appointmentCount: proposal.appointmentCount ??
      draft.appointmentCount ?? { type: "none" as const },
    emailEnabled: proposal.emailEnabled ?? draft.emailEnabled ?? true,
    textEnabled: proposal.textEnabled ?? draft.textEnabled ?? false,
    ...(emailTemplateId ? { emailTemplateId } : {}),
    ...(textTemplateId ? { textTemplateId } : {}),
  };

  if (type === "atTimeBefore" || type === "atTimeAfter") {
    return {
      ...shared,
      weeks: numberOr(proposal.weeks ?? draft.weeks, 0),
      days: numberOr(proposal.days ?? draft.days, 1),
      time: proposal.time ?? draft.time ?? { hour: 9, minute: 0 },
    };
  }

  return {
    ...shared,
    weeks: numberOr(proposal.weeks ?? draft.weeks, 0),
    days: numberOr(proposal.days ?? draft.days, 0),
    hours: numberOr(proposal.hours ?? draft.hours, 0),
    minutes: numberOr(proposal.minutes ?? draft.minutes, 0),
  };
}

export function formatAppointmentReminderSchemaIssues(
  error: z.ZodError,
): string {
  return error.issues
    .slice(0, 12)
    .map((issue) => {
      const path = issue.path.length ? issue.path.join(".") : "(reminder)";
      return `${path}: ${issue.message}`;
    })
    .join("\n");
}

export function validateMergedAppointmentReminder(
  draft: AppointmentReminderAiDraftContext,
  proposal: AppointmentReminderAiProposal,
):
  | { ok: true; reminder: AppointmentReminderUpdateModel }
  | { ok: false; issues: string } {
  const parsed = appointmentReminderSchema.safeParse(
    mergeAppointmentReminderAiProposal(draft, proposal),
  );

  if (!parsed.success) {
    return {
      ok: false,
      issues: formatAppointmentReminderSchemaIssues(parsed.error),
    };
  }

  return { ok: true, reminder: parsed.data };
}
