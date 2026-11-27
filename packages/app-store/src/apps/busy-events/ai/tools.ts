import { randomUUID } from "node:crypto";

import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";
import { getWeekIdentifier } from "@hacado/utils/time";

import { BUSY_EVENTS_APP_NAME } from "../const";
import {
  GetWeeklyBusyEventsRequestType,
  SetBusyEventsActionType,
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
        app: BUSY_EVENTS_APP_NAME,
        action,
        ...data,
      },
    },
  };
}

export const BUSY_EVENTS_AI_TOOL_DEFINITIONS: AppAIToolDefinition[] = [
  {
    name: "get_busy_events",
    description:
      "List busy events for a week (current week if omitted). Returns schedule shifts marked busy for that member app.",
    ui: {
      label: "Loading busy events…",
    },
    inputSchema: {
      type: "object",
      properties: {
        week: { type: "number" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_set_busy_events",
    description:
      "Propose setting busy events for a week (does not save). Requires week and events (schedule day/shift array).",
    ui: {
      label: "Preparing busy events…",
    },
    inputSchema: {
      type: "object",
      properties: {
        week: { type: "number" },
        events: { type: "array" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["week", "events"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_clear_busy_events",
    description:
      "Propose clearing all busy events for a week (does not save). Requires week.",
    ui: {
      label: "Preparing busy events clear…",
    },
    inputSchema: {
      type: "object",
      properties: {
        week: { type: "number" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["week"],
      additionalProperties: false,
    },
  },
];

export async function executeBusyEventsAiTool(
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
  if (name === "get_busy_events") {
    const week = Number.isFinite(Number(args.week))
      ? Math.floor(Number(args.week))
      : getWeekIdentifier(new Date());

    const events = await input.processRequest(input.appData, {
      type: GetWeeklyBusyEventsRequestType,
      week,
    });

    return { available: true, week, events };
  }

  if (name === "propose_set_busy_events") {
    const week = Number.isFinite(Number(args.week))
      ? Math.floor(Number(args.week))
      : null;

    if (week === null) return { error: "week is required" };

    if (!Array.isArray(args.events)) {
      return { error: "events array is required" };
    }

    return genericProposal(
      SetBusyEventsActionType,
      typeof args.title === "string" ? args.title : "Set busy events",
      typeof args.summary === "string" ? args.summary : undefined,
      { week, events: args.events },
    );
  }

  if (name === "propose_clear_busy_events") {
    const week = Number.isFinite(Number(args.week))
      ? Math.floor(Number(args.week))
      : null;

    if (week === null) return { error: "week is required" };

    return genericProposal(
      SetBusyEventsActionType,
      typeof args.title === "string" ? args.title : "Clear busy events",
      typeof args.summary === "string" ? args.summary : undefined,
      { week, events: [] },
    );
  }

  return { error: `Unknown busy events AI tool: ${name}` };
}
