import { randomUUID } from "node:crypto";

import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";
import { isValidObjectId } from "@hacado/types/utils";

import { APPOINTMENT_REMINDERS_APP_NAME } from "../const";
import {
  appointmentReminderSchema,
  CreateNewAppointmentReminderActionType,
  DeleteAppointmentRemindersActionType,
  GetAppointmentReminderActionType,
  GetAppointmentRemindersActionType,
  UpdateAppointmentReminderActionType,
  type GetAppointmentRemindersAction,
  type RequestAction,
} from "../models";
import { formatAppointmentReminderSchemaIssues } from "./schema";

const REMINDER_SHAPE_HINT = [
  "name is 2-256 characters.",
  "type is timeBefore, atTimeBefore, timeAfter, or atTimeAfter.",
  "timeBefore and timeAfter use weeks 0-10, days 0-31, hours 0-120, minutes 0-600, and at least one of those is greater than 0.",
  "atTimeBefore and atTimeAfter use weeks, days, and time { hour 0-23, minute 0-59 }. Weeks and days cannot both be 0.",
  "appointmentCount.type is none, lessThan, equalTo, greaterThan, lessThanOrEqualTo, or greaterThanOrEqualTo. count is required unless type is none.",
  "emailEnabled or textEnabled must be true. Omit template ids to use the built-in message.",
].join(" ");

function genericProposal(
  action: string,
  title: string,
  summary: string | undefined,
  data: Record<string, unknown>,
) {
  return {
    proposal: {
      id: randomUUID(),
      kind: "generic" as const,
      title,
      summary,
      payload: {
        app: APPOINTMENT_REMINDERS_APP_NAME,
        action,
        ...data,
      },
    },
  };
}

function readReminder(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "appointment reminder object is required" as const };
  }

  const parsed = appointmentReminderSchema.safeParse(value);
  if (!parsed.success) {
    return {
      error: "appointment reminder is invalid" as const,
      issues: formatAppointmentReminderSchemaIssues(parsed.error),
    };
  }

  return { reminder: parsed.data };
}

export const APPOINTMENT_REMINDERS_AI_TOOL_DEFINITIONS: AppAIToolDefinition[] =
  [
    {
      name: "get_appointment_reminders",
      description:
        "List appointment reminders for this org (read-only). Optional limit, offset, and search.",
      ui: {
        label: "Loading appointment reminders…",
        labelKey: "app_appointment-reminders_admin.ai.tools.loadingReminders",
      },
      inputSchema: {
        type: "object",
        properties: {
          limit: { type: "number" },
          offset: { type: "number" },
          search: { type: "string" },
        },
        additionalProperties: false,
      },
    },
    {
      name: "get_appointment_reminder",
      description:
        "Load one appointment reminder by id, including timing and channels (read-only). messageEdit says which agent updates the linked email or SMS. This record has no message body.",
      ui: {
        label: "Loading appointment reminder…",
        labelKey: "app_appointment-reminders_admin.ai.tools.loadingReminder",
      },
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string" },
        },
        required: ["id"],
        additionalProperties: false,
      },
    },
    {
      name: "propose_create_appointment_reminder",
      description: [
        "Propose creating an appointment reminder (does not save).",
        "Use this when the user wants a message sent before or after an appointment, including a first visit or a follow-up.",
        "appointmentReminder must be a full reminder.",
        REMINDER_SHAPE_HINT,
      ].join(" "),
      priority: 8,
      routingHint:
        "Use when the user wants a message sent before or after an appointment, including a first visit or a follow-up. That schedule is an appointment reminder.",
      ui: {
        label: "Preparing appointment reminder…",
        labelKey: "app_appointment-reminders_admin.ai.tools.proposingCreate",
      },
      inputSchema: {
        type: "object",
        properties: {
          appointmentReminder: { type: "object" },
          title: { type: "string" },
          summary: { type: "string" },
        },
        required: ["appointmentReminder"],
        additionalProperties: false,
      },
    },
    {
      name: "propose_update_appointment_reminder",
      description: [
        "Propose updating an appointment reminder (does not save).",
        "Requires id and a full update object, not a patch. Load it with get_appointment_reminder first.",
        "For a rewrite from a short brief, prefer the create-reminder agent.",
        "This cannot change email or SMS wording or links. Use avo_runAgent with the template id from messageEdit.",
        REMINDER_SHAPE_HINT,
      ].join(" "),
      ui: {
        label: "Preparing reminder update…",
        labelKey: "app_appointment-reminders_admin.ai.tools.proposingUpdate",
      },
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string" },
          update: { type: "object" },
          title: { type: "string" },
          summary: { type: "string" },
        },
        required: ["id", "update"],
        additionalProperties: false,
      },
    },
    {
      name: "propose_delete_appointment_reminders",
      description:
        "Propose deleting appointment reminders by id (does not delete until confirmed). Requires ids string[]. When the appointment reminders editor is open, Apply fills that form instead of deleting.",
      ui: {
        label: "Preparing reminder deletion…",
        labelKey: "app_appointment-reminders_admin.ai.tools.proposingDelete",
      },
      inputSchema: {
        type: "object",
        properties: {
          ids: { type: "array", items: { type: "string" } },
          title: { type: "string" },
          summary: { type: "string" },
        },
        required: ["ids"],
        additionalProperties: false,
      },
    },
  ];

export async function executeAppointmentRemindersAiTool(
  name: string,
  args: Record<string, unknown>,
  input: {
    appData: ConnectedAppData;
    processRequest: (
      appData: ConnectedAppData,
      request: RequestAction,
    ) => Promise<unknown>;
  },
): Promise<unknown> {
  if (name === "get_appointment_reminders") {
    const limit = Math.min(
      50,
      Math.max(1, Math.floor(Number(args.limit) || 20)),
    );

    const offset = Math.max(0, Math.floor(Number(args.offset) || 0));
    const query: Record<string, unknown> = { limit, offset };

    if (typeof args.search === "string" && args.search.trim()) {
      query.search = args.search.trim();
    }

    const result = await input.processRequest(input.appData, {
      type: GetAppointmentRemindersActionType,
      query: query as GetAppointmentRemindersAction["query"],
    } as RequestAction);

    return { available: true, ...(result as object) };
  }

  if (name === "get_appointment_reminder") {
    const id = typeof args.id === "string" ? args.id.trim() : "";
    if (!id || !isValidObjectId(id)) return { error: "id is required" };

    const reminder = await input.processRequest(input.appData, {
      type: GetAppointmentReminderActionType,
      id,
    } as RequestAction);

    if (!reminder) return { error: `Appointment reminder not found: ${id}` };

    const record = reminder as {
      emailTemplateId?: string;
      textTemplateId?: string;
    };

    return {
      available: true,
      reminder,
      ...(record.emailTemplateId || record.textTemplateId
        ? {
            messageEdit: {
              ...(record.emailTemplateId
                ? {
                    email: {
                      templateId: record.emailTemplateId,
                      agentId: "platform:email",
                    },
                  }
                : {}),
              ...(record.textTemplateId
                ? {
                    textMessage: {
                      templateId: record.textTemplateId,
                      agentId: "platform:text-message",
                    },
                  }
                : {}),
              hint: "To change wording or links, call avo_runAgent with that agentId and templateId. Do not stop because this reminder has no message body.",
            },
          }
        : {}),
    };
  }

  if (name === "propose_create_appointment_reminder") {
    const parsed = readReminder(args.appointmentReminder);
    if ("error" in parsed) return parsed;

    return genericProposal(
      CreateNewAppointmentReminderActionType,
      typeof args.title === "string"
        ? args.title
        : "Create appointment reminder",
      typeof args.summary === "string" ? args.summary : undefined,
      { appointmentReminder: parsed.reminder },
    );
  }

  if (name === "propose_update_appointment_reminder") {
    const id = typeof args.id === "string" ? args.id.trim() : "";
    if (!id || !isValidObjectId(id)) return { error: "id is required" };

    const parsed = readReminder(args.update);
    if ("error" in parsed) return parsed;

    const existing = await input.processRequest(input.appData, {
      type: GetAppointmentReminderActionType,
      id,
    } as RequestAction);

    if (!existing) return { error: `Appointment reminder not found: ${id}` };

    return genericProposal(
      UpdateAppointmentReminderActionType,
      typeof args.title === "string"
        ? args.title
        : "Update appointment reminder",
      typeof args.summary === "string" ? args.summary : undefined,
      { id, update: parsed.reminder },
    );
  }

  if (name === "propose_delete_appointment_reminders") {
    const ids = Array.isArray(args.ids)
      ? args.ids.filter(
          (id): id is string => typeof id === "string" && isValidObjectId(id),
        )
      : [];

    if (!ids.length) return { error: "ids array is required" };

    return genericProposal(
      DeleteAppointmentRemindersActionType,
      typeof args.title === "string"
        ? args.title
        : "Delete appointment reminders",
      typeof args.summary === "string" ? args.summary : undefined,
      { ids },
    );
  }

  return { error: `Unknown appointment reminders AI tool: ${name}` };
}
