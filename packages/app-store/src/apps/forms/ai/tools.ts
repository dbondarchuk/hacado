import { randomUUID } from "node:crypto";

import {
  paginationHint,
  paginationMeta,
  parseLimit,
  parseOffset,
  parseSort,
} from "@hacado/ai-tools";
import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";
import { isValidObjectId } from "@hacado/types/utils";
import { withAppAiToolsAuth } from "../../../lib/app-ai-tool-auth";
import { FORMS_APP_NAME } from "../const";
import {
  CreateFormActionType,
  CreateFormResponseActionType,
  DeleteFormActionType,
  formSchemaBase,
  SetFormArchivedActionType,
  UpdateFormActionType,
  UpdateFormResponseActionType,
} from "../models";
import { getFormResponseSchema } from "../models/utils";
import type { FormsRepositoryService } from "../service/repository-service";
import { formatFormSchemaIssues } from "./schema";

const FORM_SHAPE_HINT = [
  "name is 1-64 characters.",
  "fields has at least one field.",
  "Field name matches /^[a-z_][a-z0-9_]+$/i, length 2-64, and is unique.",
  "label is 1-64 characters and unique.",
  "description is omitted or 10-256 characters.",
  "Types name, email, phone, and checkbox have no data.",
  "oneLine data.maxLength is at most 256. multiLine data.maxLength is at most 4096.",
  "select and radio data.options has 2-32 unique { option } values, each 2-256 characters.",
  "multiSelect adds optional minSelected and maxSelected.",
  "file data.accept is extensions or mime types, and maxSizeMb is 1-100.",
].join(" ");

function restrictedFormAccess() {
  return {
    verification: "otp",
    hint: "Only customers who verify with a one-time code sent to their email or phone can submit this form. Links to the page need no extra query params.",
  };
}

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

function readId(args: Record<string, unknown>): string {
  return typeof args.id === "string" ? args.id.trim() : "";
}

function readResponseUpdate(
  args: Record<string, unknown>,
):
  | { answers: Record<string, unknown>; customerId?: string }
  | { error: string } {
  const update =
    args.update &&
    typeof args.update === "object" &&
    !Array.isArray(args.update)
      ? (args.update as Record<string, unknown>)
      : undefined;

  const answers = args.answers ?? update?.answers;
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    return { error: "answers object is required" };
  }

  const rawCustomerId = args.customerId ?? update?.customerId;
  const customerId =
    typeof rawCustomerId === "string" ? rawCustomerId.trim() : "";

  if (customerId && !isValidObjectId(customerId)) {
    return { error: "customerId is invalid" };
  }

  return {
    answers: answers as Record<string, unknown>,
    ...(customerId ? { customerId } : {}),
  };
}

function readForm(args: Record<string, unknown>) {
  const form = args.form;
  if (!form || typeof form !== "object" || Array.isArray(form)) {
    return { error: "form object is required" as const };
  }

  const parsed = formSchemaBase.safeParse(form);
  if (!parsed.success) {
    return {
      error: "form is invalid" as const,
      issues: formatFormSchemaIssues(parsed.error),
    };
  }

  return { form: parsed.data };
}

const formsAiToolDefinitions: AppAIToolDefinition[] = [
  {
    name: "list_forms",
    description: [
      "List forms for this connected forms app (read-only).",
      "Supports search, limit/offset, and sortBy name|createdAt with sortDesc.",
      "Returns summaries without fields. Use get_form for the full definition.",
      "Returns total/hasMore/nextOffset.",
    ].join(" "),
    ui: {
      label: "Loading forms…",
      labelKey: "app_forms_admin.ai.tools.loadingForms",
    },
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string" },
        limit: { type: "number" },
        offset: { type: "number" },
        sortBy: { type: "string" },
        sortDesc: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_form",
    description:
      "Load one form by id, including fields, notifications, requireCustomerId, and isArchived (read-only). Restricted forms include access (verification: otp), meaning customers verify with a code and links need no query param.",
    priority: 7,
    routingHint:
      "Before linking a communication to a page containing a form, load the form. Restricted forms use one-time code verification on the page; pass the plain page URL without a customerId query parameter.",
    ui: {
      label: "Loading form…",
      labelKey: "app_forms_admin.ai.tools.loadingForm",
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
    name: "get_form_responses",
    description: [
      "List form responses. Optional formId, search, limit/offset,",
      "and sortBy createdAt with sortDesc. Returns total/hasMore/nextOffset.",
    ].join(" "),
    ui: {
      label: "Loading responses…",
      labelKey: "app_forms_admin.ai.tools.loadingResponses",
    },
    inputSchema: {
      type: "object",
      properties: {
        formId: { type: "string" },
        search: { type: "string" },
        limit: { type: "number" },
        offset: { type: "number" },
        sortBy: { type: "string" },
        sortDesc: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_create_form",
    description: [
      "Propose creating a form (does not save). form must be a full form.",
      "Use this when the user wants questions, intake, or a waiver for someone to fill in.",
      FORM_SHAPE_HINT,
    ].join(" "),
    priority: 8,
    routingHint:
      "Use when the user wants a new form definition: questions, intake, or a waiver. Filling in answers on an existing form is propose_create_form_response.",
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
    name: "propose_update_form",
    description: [
      "Propose updating a form (does not save). Requires id and a full form, not a patch.",
      "Load the form with get_form first, then send the complete form.",
      "For a full rewrite from a short brief, prefer the create-form agent.",
      FORM_SHAPE_HINT,
    ].join(" "),
    ui: {
      label: "Preparing form update…",
      labelKey: "app_forms_admin.ai.tools.proposingUpdateForm",
    },
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        form: { type: "object" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["id", "form"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_set_form_archived",
    description: [
      "Propose archiving or unarchiving a form (does not save).",
      "Requires id and isArchived. Archived forms are hidden and do not accept responses.",
      "When the form editor is open, Apply fills that form instead of archiving.",
      "Use this from outside the editor.",
    ].join(" "),
    ui: {
      label: "Preparing archive change…",
      labelKey: "app_forms_admin.ai.tools.proposingArchiveForm",
    },
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        isArchived: { type: "boolean" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["id", "isArchived"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_delete_form",
    description: [
      "Propose deleting a form (does not save). Refused when the form has responses.",
      "If it has responses, archive it with propose_set_form_archived instead.",
      "When the forms editor is open, Apply fills that form instead of deleting.",
      "Use this from outside the editor.",
    ].join(" "),
    ui: {
      label: "Preparing form deletion…",
      labelKey: "app_forms_admin.ai.tools.proposingDeleteForm",
    },
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_create_form_response",
    description: [
      "Propose a new form response (does not save until the user applies).",
      "Use when the user wants to fill in, submit, or record answers on an existing form, including for a named customer.",
      "Call get_form first. answers is keyed by field name. Omit optional fields left blank.",
      "Pass customerId when the user names a customer or the form has requireCustomerId.",
      "Do not tell the user to type the answers when you already have them.",
      "File fields cannot be filled here.",
    ].join(" "),
    priority: 9,
    routingHint:
      "Use when the user wants to fill in, submit, or record answers on an existing form. That is a new form response, not a new form.",
    ui: {
      label: "Preparing form response…",
      labelKey: "app_forms_admin.ai.tools.proposingCreateResponse",
    },
    inputSchema: {
      type: "object",
      properties: {
        formId: { type: "string" },
        answers: { type: "object" },
        customerId: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["formId", "answers"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_update_form_response",
    description:
      "Propose updating an existing form response (does not save). Requires id and update object. A new response uses propose_create_form_response.",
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

export const FORMS_AI_TOOL_DEFINITIONS = withAppAiToolsAuth(
  formsAiToolDefinitions,
  { resource: "page", action: "update" },
);

export async function executeFormsAiTool(
  name: string,
  args: Record<string, unknown>,
  input: {
    appData: ConnectedAppData;
    repositoryService: FormsRepositoryService;
  },
): Promise<unknown> {
  if (name === "list_forms") {
    const limit = parseLimit(args, { maxLimit: 50 });
    const offset = parseOffset(args);
    const search = typeof args.search === "string" ? args.search.trim() : "";
    const sort = parseSort(args, ["name", "createdAt"], {
      id: "createdAt",
      desc: true,
    });

    const result = await input.repositoryService.getForms({
      limit,
      offset,
      search: search || undefined,
      sort,
    });

    const paging = paginationMeta({
      total: result.total,
      limit,
      offset,
      itemCount: result.items.length,
    });

    return {
      available: true,
      items: result.items.map((form) =>
        form.requireCustomerId
          ? { ...form, access: restrictedFormAccess() }
          : form,
      ),
      ...paging,
      hint: paginationHint(paging.hasMore),
    };
  }

  if (name === "get_form") {
    const id = readId(args);
    if (!id || !isValidObjectId(id)) {
      return { error: "id is required" };
    }

    const form = await input.repositoryService.getFormById(id);
    if (!form) {
      return { error: `Form not found: ${id}` };
    }

    return {
      available: true,
      form: {
        id: form._id,
        name: form.name,
        fields: form.fields,
        notifications: form.notifications ?? null,
        requireCustomerId: Boolean(form.requireCustomerId),
        isArchived: Boolean(form.isArchived),
        createdAt: form.createdAt,
        updatedAt: form.updatedAt,
        ...(form.requireCustomerId ? { access: restrictedFormAccess() } : {}),
      },
    };
  }

  if (name === "get_form_responses") {
    const limit = parseLimit(args, { maxLimit: 50 });
    const offset = parseOffset(args);
    const sort = parseSort(args, ["createdAt"], {
      id: "createdAt",
      desc: true,
    });

    const result = await input.repositoryService.getFormResponses({
      limit,
      offset,
      sort,
      formId: typeof args.formId === "string" ? args.formId : undefined,
      search: typeof args.search === "string" ? args.search.trim() : undefined,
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

  if (name === "propose_create_form") {
    const parsed = readForm(args);
    if ("error" in parsed) return parsed;

    return genericProposal(
      CreateFormActionType,
      typeof args.title === "string" ? args.title : "Create form",
      typeof args.summary === "string" ? args.summary : undefined,
      { form: parsed.form },
    );
  }

  if (name === "propose_update_form") {
    const id = readId(args);
    if (!id || !isValidObjectId(id)) {
      return { error: "id is required" };
    }

    const parsed = readForm(args);
    if ("error" in parsed) return parsed;

    const existing = await input.repositoryService.getFormById(id);
    if (!existing) {
      return { error: `Form not found: ${id}` };
    }

    return genericProposal(
      UpdateFormActionType,
      typeof args.title === "string" ? args.title : "Update form",
      typeof args.summary === "string" ? args.summary : undefined,
      { id, form: parsed.form },
    );
  }

  if (name === "propose_set_form_archived") {
    const id = readId(args);
    if (!id || !isValidObjectId(id) || typeof args.isArchived !== "boolean") {
      return { error: "id and isArchived boolean are required" };
    }

    const existing = await input.repositoryService.getFormById(id);
    if (!existing) {
      return { error: `Form not found: ${id}` };
    }

    return genericProposal(
      SetFormArchivedActionType,
      typeof args.title === "string" ? args.title : "Update form archive state",
      typeof args.summary === "string" ? args.summary : undefined,
      { id, isArchived: args.isArchived },
    );
  }

  if (name === "propose_delete_form") {
    const id = readId(args);
    if (!id || !isValidObjectId(id)) {
      return { error: "id is required" };
    }

    const existing = await input.repositoryService.getFormById(id);
    if (!existing) {
      return { error: `Form not found: ${id}` };
    }

    const responses = await input.repositoryService.getFormResponses({
      formId: id,
      limit: 1,
      offset: 0,
    });

    if (responses.total > 0) {
      return {
        error:
          "This form has responses and cannot be deleted. Archive it with propose_set_form_archived instead.",
      };
    }

    return genericProposal(
      DeleteFormActionType,
      typeof args.title === "string" ? args.title : "Delete form",
      typeof args.summary === "string" ? args.summary : undefined,
      { id },
    );
  }

  if (name === "propose_create_form_response") {
    const formId = typeof args.formId === "string" ? args.formId.trim() : "";
    if (!formId || !isValidObjectId(formId)) {
      return { error: "formId is required" };
    }

    const form = await input.repositoryService.getFormById(formId);
    if (!form) {
      return { error: `Form not found: ${formId}` };
    }

    if (form.isArchived) {
      return { error: "This form is archived and does not accept responses." };
    }

    const update = readResponseUpdate(args);
    if ("error" in update) return update;

    if (form.requireCustomerId && !update.customerId) {
      return {
        error: "customerId is required for this form",
        hint: "Look up the customer and call again with their id.",
      };
    }

    const parsed = getFormResponseSchema(form.fields, true).safeParse(
      update.answers,
    );

    if (!parsed.success) {
      return {
        error: "answers do not match this form",
        fields: form.fields.map((field) => ({
          name: field.name,
          label: field.label,
          type: field.type,
          required: Boolean(field.required),
        })),
        issues: formatFormSchemaIssues(parsed.error),
      };
    }

    return genericProposal(
      CreateFormResponseActionType,
      typeof args.title === "string" ? args.title : "Create form response",
      typeof args.summary === "string" ? args.summary : undefined,
      {
        formId,
        update: {
          answers: parsed.data,
          ...(update.customerId ? { customerId: update.customerId } : {}),
        },
      },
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
