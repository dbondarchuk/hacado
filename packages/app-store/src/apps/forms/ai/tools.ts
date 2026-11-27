import { randomUUID } from "node:crypto";

import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";

import { FORMS_APP_NAME } from "../const";
import { CreateFormActionType, UpdateFormResponseActionType } from "../models";
import type { FormsRepositoryService } from "../service/repository-service";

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
        app: FORMS_APP_NAME,
        action,
        ...data,
      },
    },
  };
}

export const FORMS_AI_TOOL_DEFINITIONS: AppAIToolDefinition[] = [
  {
    name: "list_forms",
    description: "List forms for this connected forms app (read-only).",
    ui: {
      label: "Loading forms…",
      labelKey: "app_forms_admin.ai.tools.loadingForms",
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
    name: "get_form_responses",
    description:
      "List form responses. Optional formId, search, read filter, limit.",
    ui: {
      label: "Loading responses…",
      labelKey: "app_forms_admin.ai.tools.loadingResponses",
    },
    inputSchema: {
      type: "object",
      properties: {
        formId: { type: "string" },
        limit: { type: "number" },
        offset: { type: "number" },
        search: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_create_form",
    description:
      "Propose creating a form (does not save). payload.form must match form schema fields.",
    ui: {
      label: "Preparing new form…",
      labelKey: "app_forms_admin.ai.tools.proposingCreateForm",
    },
    inputSchema: {
      type: "object",
      properties: {
        form: { type: "object" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["form"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_update_form_response",
    description:
      "Propose updating a form response (does not save). Requires id and update object.",
    ui: {
      label: "Preparing response update…",
      labelKey: "app_forms_admin.ai.tools.proposingResponseUpdate",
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
];

export async function executeFormsAiTool(
  name: string,
  args: Record<string, unknown>,
  input: {
    appData: ConnectedAppData;
    repositoryService: FormsRepositoryService;
  },
): Promise<unknown> {
  if (name === "list_forms") {
    const limit = Math.min(
      50,
      Math.max(1, Math.floor(Number(args.limit) || 20)),
    );

    const offset = Math.max(0, Math.floor(Number(args.offset) || 0));
    const search = typeof args.search === "string" ? args.search.trim() : "";

    const result = await input.repositoryService.getForms({
      limit,
      offset,
      search: search || undefined,
    });

    return { available: true, ...result };
  }

  if (name === "get_form_responses") {
    const limit = Math.min(
      50,
      Math.max(1, Math.floor(Number(args.limit) || 20)),
    );

    const offset = Math.max(0, Math.floor(Number(args.offset) || 0));

    const result = await input.repositoryService.getFormResponses({
      limit,
      offset,
      formId: typeof args.formId === "string" ? args.formId : undefined,
      search: typeof args.search === "string" ? args.search.trim() : undefined,
    });

    return { available: true, ...result };
  }

  if (name === "propose_create_form") {
    const form = args.form;
    if (!form || typeof form !== "object" || Array.isArray(form)) {
      return { error: "form object is required" };
    }

    return genericProposal(
      CreateFormActionType,
      typeof args.title === "string" ? args.title : "Create form",
      typeof args.summary === "string" ? args.summary : undefined,
      { form },
    );
  }

  if (name === "propose_update_form_response") {
    const id = typeof args.id === "string" ? args.id.trim() : "";
    const update = args.update;

    if (!id || !update || typeof update !== "object" || Array.isArray(update)) {
      return { error: "id and update object are required" };
    }

    return genericProposal(
      UpdateFormResponseActionType,
      typeof args.title === "string" ? args.title : "Update form response",
      typeof args.summary === "string" ? args.summary : undefined,
      { id, update },
    );
  }

  return { error: `Unknown forms AI tool: ${name}` };
}
