import { randomUUID } from "node:crypto";

import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";
import type { IConfigurationService } from "@hacado/types/services";
import { getWeekIdentifier } from "@hacado/utils/time";

import { withAppAiToolsAuth } from "../../../lib/app-ai-tool-auth";
import { WEEKLY_SCHEDULE_APP_NAME } from "../const";
import { SetSchedulesActionType } from "../models";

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
        app: WEEKLY_SCHEDULE_APP_NAME,
        action,
        ...data,
      },
    },
  };
}

const weeklyScheduleAiToolDefinitions: AppAIToolDefinition[] = [
  {
    name: "get_weekly_schedule",
    description:
      "Read the default org schedule configuration and weekly schedule overrides for a week (current week if omitted). Optional memberId for member-scoped view.",
    ui: {
      label: "Loading weekly schedule…",
    },
    inputSchema: {
      type: "object",
      properties: {
        week: { type: "number" },
        memberId: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_update_weekly_schedule",
    description:
      "Propose updating weekly schedule exceptions (does not save until confirmed). Requires schedules: record of week id to day/shift arrays. Optional replaceExisting, memberId.",
    ui: {
      label: "Preparing weekly schedule change…",
    },
    inputSchema: {
      type: "object",
      properties: {
        schedules: { type: "object" },
        replaceExisting: { type: "boolean" },
        memberId: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["schedules"],
      additionalProperties: false,
    },
  },
];

export const WEEKLY_SCHEDULE_AI_TOOL_DEFINITIONS = withAppAiToolsAuth(
  weeklyScheduleAiToolDefinitions,
  { resource: "schedule", action: "update" },
);

export async function executeWeeklyScheduleAiTool(
  name: string,
  args: Record<string, unknown>,
  input: {
    appData: ConnectedAppData;
    configurationService: IConfigurationService;
    getWeeklySchedule: (
      appData: ConnectedAppData,
      week: number,
      memberId?: string,
    ) => Promise<unknown>;
  },
): Promise<unknown> {
  if (name === "get_weekly_schedule") {
    const week = Number.isFinite(Number(args.week))
      ? Math.floor(Number(args.week))
      : getWeekIdentifier(new Date());

    const memberId =
      typeof args.memberId === "string" ? args.memberId : undefined;

    const [defaultSchedule, weekly] = await Promise.all([
      input.configurationService.getConfiguration("schedule"),
      input.getWeeklySchedule(input.appData, week, memberId),
    ]);

    return {
      available: true,
      week,
      defaultSchedule,
      weekly,
    };
  }

  if (name === "propose_update_weekly_schedule") {
    const schedules = args.schedules;
    if (
      !schedules ||
      typeof schedules !== "object" ||
      Array.isArray(schedules)
    ) {
      return { error: "schedules object is required" };
    }

    const proposalData: Record<string, unknown> = { schedules };

    if (typeof args.memberId === "string") {
      proposalData.memberId = args.memberId;
    }

    if (args.replaceExisting !== undefined) {
      proposalData.replaceExisting = args.replaceExisting === true;
    }

    return genericProposal(
      SetSchedulesActionType,
      typeof args.title === "string" ? args.title : "Update weekly schedule",
      typeof args.summary === "string" ? args.summary : undefined,
      proposalData,
    );
  }

  return { error: `Unknown weekly schedule AI tool: ${name}` };
}
