import { randomUUID } from "node:crypto";

import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";

import { APPOINTMENT_REMINDERS_APP_NAME } from "../const";
import {
  CreateNewAppointmentReminderActionType,
  DeleteAppointmentRemindersActionType,
  GetAppointmentRemindersActionType,
  type GetAppointmentRemindersAction,
  type RequestAction,
} from "../models";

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

export const APPOINTMENT_REMINDERS_AI_TOOL_DEFINITIONS: AppAIToolDefinition[] =
  [
    {
      name: "get_appointment_reminders",
      description:
        "List appointment reminders for this org. Optional query.limit and query.offset.",
      ui: {
        label: "Loading appointment reminders…",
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
      name: "propose_create_appointment_reminder",
      description:
        "Propose creating an appointment reminder (does not save). Requires appointmentReminder object matching reminder schema.",
      ui: {
        label: "Preparing appointment reminder…",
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
      name: "propose_delete_appointment_reminders",
      description:
        "Propose deleting appointment reminders by id (does not delete until confirmed). Requires ids string[].",
      ui: {
        label: "Preparing reminder deletion…",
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

  if (name === "propose_create_appointment_reminder") {
    const appointmentReminder = args.appointmentReminder;
    if (
      !appointmentReminder ||
      typeof appointmentReminder !== "object" ||
      Array.isArray(appointmentReminder)
    ) {
      return { error: "appointmentReminder object is required" };
    }

    return genericProposal(
      CreateNewAppointmentReminderActionType,
      typeof args.title === "string"
        ? args.title
        : "Create appointment reminder",
      typeof args.summary === "string" ? args.summary : undefined,
      { appointmentReminder },
    );
  }

  if (name === "propose_delete_appointment_reminders") {
    const ids = Array.isArray(args.ids)
      ? args.ids.filter((id) => typeof id === "string")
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
