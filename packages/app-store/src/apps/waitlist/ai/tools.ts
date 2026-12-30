import { randomUUID } from "node:crypto";

import {
  paginationHint,
  paginationMeta,
  parseDateRange,
  parseLimit,
  parseOffset,
  parseSort,
} from "@hacado/ai-tools";
import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";

import { withAppAiToolsAuthByName } from "../../../lib/app-ai-tool-auth";
import { WAITLIST_APP_NAME } from "../const";
import {
  CreateWaitlistEntryActionType,
  DismissWaitlistEntriesActionType,
} from "../models";
import type { WaitlistStatus } from "../models/waitlist";
import type { WaitlistRepositoryService } from "../service/repository-service";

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
        app: WAITLIST_APP_NAME,
        action,
        ...data,
      },
    },
  };
}

const waitlistAiToolDefinitions: AppAIToolDefinition[] = [
  {
    name: "get_waitlist_entries",
    description: [
      "List waitlist entries for this organization.",
      "Optional filters: status, customerId, memberId, start/end (preferred-date range).",
      "Supports limit/offset and sortBy createdAt|status with sortDesc.",
      "Returns total/hasMore/nextOffset.",
    ].join(" "),
    ui: {
      label: "Loading waitlist…",
      labelKey: "app_waitlist_admin.ai.tools.loadingEntries",
    },
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "array", items: { type: "string" } },
        customerId: { type: "string" },
        memberId: { type: "string" },
        start: { type: "string" },
        end: { type: "string" },
        limit: { type: "number" },
        offset: { type: "number" },
        sortBy: { type: "string" },
        sortDesc: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_dismiss_waitlist_entries",
    description:
      "Propose dismissing waitlist entries by id (does not dismiss until confirmed). payload: ids string[].",
    ui: {
      label: "Preparing waitlist dismiss…",
      labelKey: "app_waitlist_admin.ai.tools.proposingDismiss",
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
  {
    name: "propose_create_waitlist_entry",
    description:
      "Propose adding a customer to the waitlist (does not save). Requires customerId; optional optionId, note, preferredDates.",
    ui: {
      label: "Preparing waitlist entry…",
      labelKey: "app_waitlist_admin.ai.tools.proposingCreateEntry",
    },
    inputSchema: {
      type: "object",
      properties: {
        customerId: { type: "string" },
        optionId: { type: "string" },
        note: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["customerId"],
      additionalProperties: true,
    },
  },
];

export const WAITLIST_AI_TOOL_DEFINITIONS = withAppAiToolsAuthByName(
  waitlistAiToolDefinitions,
  {
    get_waitlist_entries: { resource: "appointment", action: "read" },
    propose_dismiss_waitlist_entries: {
      resource: "appointment",
      action: "update",
    },
    propose_create_waitlist_entry: {
      resource: "appointment",
      action: "create",
    },
  },
);

export async function executeWaitlistAiTool(
  name: string,
  args: Record<string, unknown>,
  input: {
    appData: ConnectedAppData;
    repositoryService: WaitlistRepositoryService;
  },
): Promise<unknown> {
  if (name === "get_waitlist_entries") {
    const limit = parseLimit(args, { maxLimit: 50 });
    const offset = parseOffset(args);
    const range = parseDateRange(args);
    const sort = parseSort(args, ["createdAt", "status"], {
      id: "createdAt",
      desc: false,
    });

    const result = await input.repositoryService.getWaitlistEntries({
      limit,
      offset,
      sort,
      range,
      status: Array.isArray(args.status)
        ? (args.status as (WaitlistStatus | "expired")[])
        : undefined,
      customerId:
        typeof args.customerId === "string" ? args.customerId : undefined,
      memberId: typeof args.memberId === "string" ? args.memberId : undefined,
    });

    const paging = paginationMeta({
      total: result.total,
      limit,
      offset,
      itemCount: result.items.length,
    });

    return {
      available: true,
      items: result.items,
      ...paging,
      hint: paginationHint(paging.hasMore),
    };
  }

  if (name === "propose_dismiss_waitlist_entries") {
    const ids = Array.isArray(args.ids)
      ? args.ids.filter((id) => typeof id === "string")
      : [];

    if (!ids.length) return { error: "ids array is required" };

    return genericProposal(
      DismissWaitlistEntriesActionType,
      typeof args.title === "string" ? args.title : "Dismiss waitlist entries",
      typeof args.summary === "string" ? args.summary : undefined,
      { ids },
    );
  }

  if (name === "propose_create_waitlist_entry") {
    const customerId =
      typeof args.customerId === "string" ? args.customerId.trim() : "";

    if (!customerId) return { error: "customerId is required" };

    const entry: Record<string, unknown> = {
      customerId,
      asSoonAsPossible: args.asSoonAsPossible !== false,
    };

    if (typeof args.optionId === "string") entry.optionId = args.optionId;
    if (typeof args.note === "string") entry.note = args.note;
    if (args.dates) entry.dates = args.dates;

    return genericProposal(
      CreateWaitlistEntryActionType,
      typeof args.title === "string" ? args.title : "Add waitlist entry",
      typeof args.summary === "string" ? args.summary : undefined,
      { entry },
    );
  }

  return { error: `Unknown waitlist AI tool: ${name}` };
}
