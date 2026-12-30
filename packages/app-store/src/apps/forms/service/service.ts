import { checkRateLimit } from "@hacado/ai-core";
import { getLocale } from "@hacado/i18n/server";
import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import {
  AIAgentDescriptor,
  AIAgentRunContext,
  AIAgentRunResult,
  ApiRequest,
  ApiResponse,
  AppAIToolDefinition,
  CommandSearchInput,
  ConnectedAppData,
  ConnectedAppRequestError,
  ConnectedAppUninstallResult,
  createAppProcessStream,
  DashboardNotification,
  IAIAgentProvider,
  IAIToolsProvider,
  IAvoActionProvider,
  ICommandSearchProvider,
  IConnectedApp,
  IConnectedAppProps,
  IDashboardNotifierApp,
  isAppProcessStream,
} from "@hacado/types/apps";
import {
  CUSTOMER_SESSION_COOKIE,
  readCookieValue,
} from "@hacado/types/customer-auth";
import { Customer, CustomerSearchField } from "@hacado/types/customers";
import type { EventSource } from "@hacado/types/events";
import { customerEventSource, systemEventSource } from "@hacado/types/events";
import { SessionUser } from "@hacado/types/users";
import { fileNameToMimeType } from "@hacado/utils/assets";
import { getClientIp as resolveClientIp } from "@hacado/utils/client-ip";
import { parseJSON } from "@hacado/utils/fetch-with-json";
import { buildAssetUrl } from "@hacado/utils/file";
import { readHttpQuery } from "@hacado/utils/http-query";
import { hasPermission } from "@hacado/utils/permissions";
import { getTemplateArguments } from "@hacado/utils/template-arguments";
import { getAdminUrl, getWebsiteUrl } from "@hacado/utils/website";
import { v4 as uuidv4 } from "uuid";
import { matchAppAdminRoute } from "../../../lib/admin-route";
import {
  parseAvoAction,
  rejectUnknownAvoAction,
} from "../../../lib/avo-action";
import { getFormAiAction } from "../ai/actions";
import { runFormAiGenerate } from "../ai/run";
import { validateMergedForm, type FormAiDraftContext } from "../ai/schema";
import { executeFormsAiTool, FORMS_AI_TOOL_DEFINITIONS } from "../ai/tools";
import { getEmailTemplate } from "../emails/utils";
import {
  CheckFormNameUniqueAction,
  CheckFormNameUniqueActionType,
  CreateFormAction,
  CreateFormActionType,
  CreateFormResponseAction,
  CreateFormResponseActionType,
  DeleteFormAction,
  DeleteFormActionType,
  DeleteFormResponseAction,
  DeleteFormResponseActionType,
  DeleteSelectedFormResponsesAction,
  DeleteSelectedFormResponsesActionType,
  DeleteSelectedFormsAction,
  DeleteSelectedFormsActionType,
  FormAnswer,
  FormModel,
  FormResponseModel,
  FormsAiGenerateAction,
  FormsAiGenerateActionType,
  formSchemaBase,
  FormsFieldType,
  GetFormByIdAction,
  GetFormByIdActionType,
  GetFormResponseByIdAction,
  GetFormResponseByIdActionType,
  GetFormResponsesAction,
  GetFormResponsesActionType,
  GetFormsAction,
  GetFormsActionType,
  MarkFormResponsesReadActionType,
  ReassignFormResponsesAction,
  ReassignFormResponsesActionType,
  SetFormArchivedAction,
  SetFormArchivedActionType,
  SetFormsArchivedAction,
  SetFormsArchivedActionType,
  UpdateFormAction,
  UpdateFormActionType,
  UpdateFormResponseAction,
  UpdateFormResponseActionType,
} from "../models";
import * as adminSchemas from "../models/app";
import { FORM_RESPONSE_CREATED_EVENT_TYPE } from "../models/events";
import { getFormResponseSchema } from "../models/utils";
import { FormsAdminAllKeys } from "../translations/types";
import { FormsRepositoryService } from "./repository-service";
import {
  getFormsUnreadResponsesBadges,
  markFormResponsesRead,
} from "./unread-responses-badge";

const formsAdminRoutes = [
  {
    method: "GET",
    path: "forms",
    schema: adminSchemas.getFormsActionSchema,
    action: adminSchemas.GetFormsActionType,
    input: "query",
  },
  {
    method: "GET",
    path: "forms/:formId",
    schema: adminSchemas.getFormByIdActionSchema,
    action: adminSchemas.GetFormByIdActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "forms",
    schema: adminSchemas.createFormActionSchema,
    action: adminSchemas.CreateFormActionType,
    input: "form",
  },
  {
    method: "PUT",
    path: "forms/:formId",
    schema: adminSchemas.updateFormActionSchema,
    action: adminSchemas.UpdateFormActionType,
    input: "form",
  },
  {
    method: "DELETE",
    path: "forms/:formId",
    schema: adminSchemas.deleteFormActionSchema,
    action: adminSchemas.DeleteFormActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "forms/bulk-deletions",
    schema: adminSchemas.deleteSelectedFormsActionSchema,
    action: adminSchemas.DeleteSelectedFormsActionType,
    input: "merge",
  },
  {
    method: "PATCH",
    path: "forms/:formId",
    schema: adminSchemas.setFormArchivedActionSchema,
    action: adminSchemas.SetFormArchivedActionType,
    input: "merge",
  },
  {
    method: "PATCH",
    path: "forms",
    schema: adminSchemas.setFormsArchivedActionSchema,
    action: adminSchemas.SetFormsArchivedActionType,
    input: "merge",
  },
  {
    method: "GET",
    path: "forms/name-availability",
    schema: adminSchemas.checkFormNameUniqueActionSchema,
    action: adminSchemas.CheckFormNameUniqueActionType,
    input: "flatQuery",
  },
  {
    method: "GET",
    path: "responses",
    schema: adminSchemas.getFormResponsesActionSchema,
    action: adminSchemas.GetFormResponsesActionType,
    input: "query",
  },
  {
    method: "GET",
    path: "responses/:responseId",
    schema: adminSchemas.getFormResponseByIdActionSchema,
    action: adminSchemas.GetFormResponseByIdActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "forms/:formId/responses",
    schema: adminSchemas.createFormResponseActionSchema,
    action: adminSchemas.CreateFormResponseActionType,
    input: "newResponse",
  },
  {
    method: "PUT",
    path: "responses/:responseId",
    schema: adminSchemas.updateFormResponseActionSchema,
    action: adminSchemas.UpdateFormResponseActionType,
    input: "update",
  },
  {
    method: "DELETE",
    path: "responses/:responseId",
    schema: adminSchemas.deleteFormResponseActionSchema,
    action: adminSchemas.DeleteFormResponseActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "responses/bulk-deletions",
    schema: adminSchemas.deleteSelectedFormResponsesActionSchema,
    action: adminSchemas.DeleteSelectedFormResponsesActionType,
    input: "merge",
  },
  {
    method: "POST",
    path: "responses/reassignments",
    schema: adminSchemas.reassignFormResponsesActionSchema,
    action: adminSchemas.ReassignFormResponsesActionType,
    input: "merge",
  },
  {
    method: "PUT",
    path: "responses/read",
    schema: adminSchemas.markFormResponsesReadActionSchema,
    action: adminSchemas.MarkFormResponsesReadActionType,
    input: "empty",
  },
  {
    method: "POST",
    path: "ai/generate",
    schema: adminSchemas.formsAiGenerateActionSchema,
    action: adminSchemas.FormsAiGenerateActionType,
    input: "merge",
  },
] as const;

export class FormsConnectedApp
  implements
    IConnectedApp,
    IDashboardNotifierApp,
    ICommandSearchProvider,
    IAIToolsProvider,
    IAIAgentProvider,
    IAvoActionProvider
{
  protected readonly loggerFactory: LoggerFactory;

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "FormsConnectedApp",
      props.organizationId,
    );
  }

  public async getInitialNotifications(
    appData: ConnectedAppData,
    memberId: string,
    _date?: Date,
  ): Promise<DashboardNotification[]> {
    const badges = await getFormsUnreadResponsesBadges(
      appData._id,
      appData.organizationId,
      memberId,
      this.props.getDbConnection,
      this.props.services,
    );

    return [
      {
        type: "form-responses-unread",
        badges,
      },
    ];
  }

  public async getRequiredPermissionForAdminCall(
    _appData: ConnectedAppData,
    slug: string[],
    request: Request,
  ) {
    const type = matchAppAdminRoute(formsAdminRoutes, slug, request.method)
      ?.route.action;

    if (type === GetFormResponsesActionType) {
      const parsed = adminSchemas.getFormResponsesActionSchema.safeParse({
        query: readHttpQuery(request, [
          "sort",
          "formId",
          "customerId",
          "range",
        ]),
      });

      if (parsed.success) {
        const customerIds = parsed.data.query.customerId;
        if (
          typeof customerIds === "string" ||
          (Array.isArray(customerIds) && customerIds.length > 0)
        ) {
          return { resource: "customer", action: "read" } as const;
        }
      }
    }

    switch (type) {
      case CreateFormActionType:
      case UpdateFormActionType:
      case DeleteFormActionType:
      case GetFormsActionType:
      case GetFormByIdActionType:
      case GetFormResponsesActionType:
      case GetFormResponseByIdActionType:
      case UpdateFormResponseActionType:
      case DeleteFormResponseActionType:
      case DeleteSelectedFormsActionType:
      case DeleteSelectedFormResponsesActionType:
      case ReassignFormResponsesActionType:
      case SetFormArchivedActionType:
      case SetFormsArchivedActionType:
      case CreateFormResponseActionType:
      case CheckFormNameUniqueActionType:
      case MarkFormResponsesReadActionType:
      case FormsAiGenerateActionType:
        return { resource: "page", action: "update" } as const;
      default:
        return { resource: "app", action: "useCompany" } as const;
    }
  }

  public getRequiredPermissionForAvoAction(
    _appData: ConnectedAppData,
    action: string,
  ) {
    switch (action) {
      case CreateFormActionType:
      case UpdateFormActionType:
      case DeleteFormActionType:
      case SetFormArchivedActionType:
      case CreateFormResponseActionType:
      case UpdateFormResponseActionType:
        return { resource: "page", action: "update" } as const;
      default:
        return { resource: "app", action: "useCompany" } as const;
    }
  }

  public async processAvoAction(
    appData: ConnectedAppData,
    action: string,
    payload: Record<string, unknown>,
    user: SessionUser,
    _source?: EventSource,
    request?: ApiRequest,
  ) {
    const schema = {
      [CreateFormActionType]: adminSchemas.createFormActionSchema,
      [UpdateFormActionType]: adminSchemas.updateFormActionSchema,
      [DeleteFormActionType]: adminSchemas.deleteFormActionSchema,
      [SetFormArchivedActionType]: adminSchemas.setFormArchivedActionSchema,
      [CreateFormResponseActionType]:
        adminSchemas.createFormResponseActionSchema,
      [UpdateFormResponseActionType]:
        adminSchemas.updateFormResponseActionSchema,
    }[action];

    if (!schema) rejectUnknownAvoAction(action);

    const data = parseAvoAction(schema, payload, "invalid_forms_request");
    return this.runAdminOperation(
      appData,
      action,
      data,
      request ?? new Request("http://localhost"),
      user,
    );
  }

  public async processAdminCall(
    appData: ConnectedAppData,
    slug: string[],
    request: ApiRequest,
    user: SessionUser,
  ) {
    const match = matchAppAdminRoute(formsAdminRoutes, slug, request.method);
    if (!match) return undefined;

    const { route, params } = match;
    const id = params.formId ?? params.responseId;
    let input: unknown;
    if (route.input === "query" || route.input === "flatQuery") {
      const query = readHttpQuery(
        request,
        ["sort", "priorityIds", "isArchived", "formId", "customerId", "range"],
        { booleanArrayFields: ["isArchived"] },
      );

      input = route.input === "query" ? { query } : query;
    } else if (route.input === "params") input = { id };
    else if (route.input === "empty") input = {};
    else {
      const body: unknown = parseJSON(await request.text());
      if (route.input === "form") input = { ...(id ? { id } : {}), form: body };
      else if (route.input === "newResponse") {
        input = { formId: params.formId, update: body };
      } else if (route.input === "update") input = { id, update: body };
      else {
        input = {
          ...(body && typeof body === "object" ? body : {}),
          ...(id ? { id } : {}),
        };
      }
    }

    const parsed = route.schema.safeParse(input);
    if (!parsed.success) {
      throw new ConnectedAppRequestError(
        "invalid_forms_request",
        { request: input },
        400,
        parsed.error.message,
      );
    }

    const result = await this.runAdminOperation(
      appData,
      route.action,
      parsed.data,
      request,
      user,
    );

    return isAppProcessStream(result) ? result : Response.json(result ?? null);
  }

  private async runAdminOperation(
    appData: ConnectedAppData,
    type: string,
    data: any,
    apiRequest: ApiRequest,
    user: SessionUser,
  ) {
    const request = data;
    const logger = this.loggerFactory("admin");
    logger.debug(
      { appId: appData._id, type: type },
      "Processing forms request",
    );

    if (apiRequest === undefined || !user?.memberId) {
      throw new ConnectedAppRequestError(
        "invalid_forms_request",
        { request },
        400,
        "Missing request context",
      );
    }

    const memberId = user.memberId;
    switch (type) {
      case CreateFormActionType:
        return this.processCreateFormRequest(appData, data);
      case UpdateFormActionType:
        return this.processUpdateFormRequest(appData, data);
      case DeleteFormActionType:
        return this.processDeleteFormRequest(appData, data);
      case GetFormsActionType:
        return this.processGetFormsRequest(appData, data);
      case GetFormByIdActionType:
        return this.processGetFormByIdRequest(appData, data);
      case GetFormResponsesActionType:
        return this.processGetFormResponsesRequest(appData, data);
      case GetFormResponseByIdActionType:
        return this.processGetFormResponseByIdRequest(appData, data);
      case UpdateFormResponseActionType:
        return this.processUpdateFormResponseRequest(appData, data);
      case DeleteFormResponseActionType:
        return this.processDeleteFormResponseRequest(appData, data);
      case DeleteSelectedFormsActionType:
        return this.processDeleteSelectedFormsRequest(appData, data);
      case DeleteSelectedFormResponsesActionType:
        return this.processDeleteSelectedFormResponsesRequest(appData, data);
      case ReassignFormResponsesActionType:
        return this.processReassignFormResponsesRequest(appData, data);
      case SetFormArchivedActionType:
        return this.processSetFormArchivedRequest(appData, data);
      case SetFormsArchivedActionType:
        return this.processSetFormsArchivedRequest(appData, data);
      case CreateFormResponseActionType:
        return this.processCreateFormResponseRequest(appData, data, memberId);
      case CheckFormNameUniqueActionType:
        return this.processCheckFormNameUniqueRequest(appData, data);
      case MarkFormResponsesReadActionType:
        return this.processMarkFormResponsesReadRequest(appData, memberId);
      case FormsAiGenerateActionType:
        return this.processFormsAiGenerateRequest(appData, data);
      default:
        logger.warn({ type: (data as any).type }, "Unknown forms request type");
        return null;
    }
  }

  public async install(appData: ConnectedAppData): Promise<void> {
    const logger = this.loggerFactory("install");
    logger.debug({ appId: appData._id }, "Installing forms app");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      await repositoryService.install();
      logger.info({ appId: appData._id }, "Forms app installed successfully");
    } catch (error: any) {
      logger.error(
        { appId: appData._id, error: error?.message || error?.toString() },
        "Error installing forms app",
      );

      throw error;
    }
  }

  public async unInstall(
    appData: ConnectedAppData,
  ): Promise<ConnectedAppUninstallResult> {
    const logger = this.loggerFactory("unInstall");
    logger.debug({ appId: appData._id }, "Uninstalling forms app");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      await repositoryService.unInstall(appData._id);
      logger.info({ appId: appData._id }, "Forms app uninstalled successfully");
    } catch (error: any) {
      logger.error(
        { appId: appData._id, error: error?.message || error?.toString() },
        "Error uninstalling forms app",
      );

      throw error;
    }

    return { success: true, code: "ok" };
  }

  public async processAppCall(
    appData: ConnectedAppData,
    slug: string[],
    request: ApiRequest,
  ): Promise<ApiResponse> {
    const logger = this.loggerFactory("processAppCall");
    logger.debug({ appId: appData._id, slug, request }, "Processing app call");
    if (
      slug.length === 1 &&
      slug[0] === "forms" &&
      request.method.toUpperCase() === "POST"
    ) {
      const contentType = request.headers.get("content-type") ?? "";
      const isFormData =
        contentType.includes("multipart/form-data") ||
        contentType.includes("application/x-www-form-urlencoded");

      if (!isFormData) {
        logger.warn(
          { appId: appData._id, contentType },
          "Invalid content type",
        );

        return Response.json(
          {
            success: false,
            code: "invalid_content_type",
            error: "Invalid content type",
          },
          { status: 400 },
        );
      }

      const formDataResult = await this.processFormDataSubmission(
        appData,
        request,
      );

      logger.debug(
        { appId: appData._id, slug },
        "Form data submission processed",
      );

      return formDataResult;
    }

    logger.warn({ appId: appData._id, slug }, "Unknown app call");
    return Response.json(
      { success: false, code: "unknown_app_call", error: "Unknown app call" },
      { status: 404 },
    );
  }

  private async processFormDataSubmission(
    appData: ConnectedAppData,
    request: ApiRequest,
  ): Promise<ApiResponse> {
    const logger = this.loggerFactory("processFormDataSubmission");
    logger.debug({ appId: appData._id }, "Parsing form data submission");
    const formData = await request.formData();
    if (formData.getAll("_website").some((value) => value !== "")) {
      logger.info({ appId: appData._id }, "Honeypot field filled");
      return Response.json({ success: true }, { status: 200 });
    }

    const formId = formData.get("formId");
    if (typeof formId !== "string" || !formId.trim()) {
      logger.warn({ formId }, "Form ID not found");
      return Response.json(
        {
          success: false,
          code: "formId_required",
          error: "formId is required",
        },
        { status: 400 },
      );
    }

    logger.debug({ formId }, "Form ID found");

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const json = formData.get("json") as string;
    if (!json) {
      logger.warn({ json }, "JSON not found");
      return Response.json(
        { success: false, code: "json_required", error: "json is required" },
        { status: 400 },
      );
    }

    logger.debug({ formId }, "JSON found");

    const data = parseJSON(json);
    for (const [key, value] of formData.entries()) {
      if (key.startsWith("file_")) {
        data[key.slice(5)] = value;
      }
    }

    logger.debug({ formId }, "Form data parsed");

    const submissionUrl = (formData.get("_url") as string)?.trim() || undefined;
    const submissionIp = this.getClientIp(request);
    const submissionUserAgent =
      request.headers.get("user-agent")?.trim() || undefined;

    const form = await repositoryService.getFormById(formId.trim());
    if (!form || form.isArchived) {
      logger.warn({ formId }, "Form not found or archived");
      return Response.json(
        {
          success: false,
          code: "form_not_found_or_archived",
          error: "Form not found or archived",
        },
        { status: 404 },
      );
    }

    logger.debug({ formId }, "Form found");

    let customer: Customer | null = null;

    if (form.requireCustomerId) {
      const sessionToken = readCookieValue(
        request.headers.get("cookie"),
        CUSTOMER_SESSION_COOKIE,
      );

      const session =
        await this.props.services.customerAuthService.authorizeSession(
          sessionToken,
        );

      if (!session || session.organizationId !== appData.organizationId) {
        logger.warn(
          { formId },
          "Customer verification required but no valid session",
        );

        return Response.json(
          {
            success: false,
            code: "customer_verification_required",
            error:
              "Please verify your email or phone with the code we sent you to submit this form.",
          },
          { status: 401 },
        );
      }

      customer = await this.props.services.customersService.getCustomer(
        session.customerId,
      );

      if (!customer) {
        logger.warn(
          { formId, customerId: session.customerId },
          "Verified customer not found for required form",
        );

        return Response.json(
          {
            success: false,
            code: "customer_verification_required",
            error:
              "Please verify your email or phone with the code we sent you to submit this form.",
          },
          { status: 401 },
        );
      }

      logger.debug(
        { formId, customerId: customer._id },
        "Customer verified by OTP session for required form",
      );
    }

    const schema = getFormResponseSchema(form.fields, false);
    const result = schema.safeParse(data);
    if (!result.success) {
      logger.warn({ formId, error: result.error }, "Invalid form response");
      return Response.json(
        {
          success: false,
          code: "invalid_form_response",
          error: result.error.message,
        },
        { status: 400 },
      );
    }

    if (
      Object.keys(result.data).some(
        (name) => !form.fields.some((field) => field.name === name),
      )
    ) {
      logger.warn({ formId }, "Some answers are not in the form");
      return Response.json(
        {
          success: false,
          code: "invalid_form_response",
          error: "Some answers are not in the form",
        },
        { status: 400 },
      );
    }

    if (!form.requireCustomerId) {
      const emailFields = form.fields
        .filter((field) => field.type === "email")
        .map((field) => field.name);

      const phoneFields = form.fields
        .filter((field) => field.type === "phone")
        .map((field) => field.name);

      const nameFields = form.fields
        .filter((field) => field.type === "name")
        .map((field) => field.name);

      const searches = [
        ...emailFields.map((field) => ({
          search: result.data[field] as string,
          field: "email" as CustomerSearchField,
        })),
        ...phoneFields.map((field) => ({
          search: result.data[field] as string,
          field: "phone" as CustomerSearchField,
        })),
      ];

      logger.debug({ formId, searches }, "Searching for customer");
      customer =
        await this.props.services.customersService.findCustomerBySearchFields(
          searches,
        );

      if (!customer) {
        logger.debug({ formId }, "Customer not found");
        if (
          nameFields.length > 0 &&
          (emailFields.length > 0 || phoneFields.length > 0)
        ) {
          logger.debug(
            { formId },
            "Creating customer from name and email/phone",
          );

          customer = await this.props.services.customersService.createCustomer(
            {
              name: result.data[nameFields[0]] as string,
              email:
                emailFields.length > 0
                  ? (result.data[emailFields[0]] as string)
                  : "",
              phone:
                phoneFields.length > 0
                  ? (result.data[phoneFields[0]] as string)
                  : "",
              knownNames:
                nameFields.length > 0
                  ? nameFields
                      .slice(1)
                      .map((fieldName) => result.data[fieldName] as string)
                      .filter(Boolean)
                  : [],
              knownEmails:
                emailFields.length > 0
                  ? emailFields
                      .slice(1)
                      .map((fieldName) => result.data[fieldName] as string)
                      .filter(Boolean)
                  : [],
              knownPhones:
                phoneFields.length > 0
                  ? phoneFields
                      .slice(1)
                      .map((fieldName) => result.data[fieldName] as string)
                      .filter(Boolean)
                  : [],
              requireDeposit: "inherit",
            },
            await this.props.services.connectedAppsService.attachPublicEventContext(
              { actor: "customer" },
              request,
            ),
          );

          logger.debug(
            { formId, customerId: customer._id },
            "Customer created",
          );
        }
      } else {
        logger.debug({ formId, customerId: customer._id }, "Customer found");
      }
    }

    logger.debug({ formId, customerId: customer?._id }, "Processing answers");
    const normalizedAnswers: FormAnswer[] = [];
    for (const [name, value] of Object.entries(result.data)) {
      let answerValue: string | boolean | string[] | null = value as
        | string
        | boolean
        | string[]
        | null;

      const field = form.fields.find((field) => field.name === name)!;
      if (value instanceof File) {
        logger.debug(
          { formId, name, value: value.name },
          "Processing file answer",
        );

        const filename = `forms/${form._id}/${uuidv4()}-${value.name}`;
        const fileSource = customer?._id
          ? customerEventSource(customer._id)
          : systemEventSource;

        const asset = await this.props.services.assetsService.createAsset(
          {
            filename,
            mimeType:
              value.type ||
              fileNameToMimeType(value.name) ||
              "application/octet-stream",
            description: `${form.name} - ${field.label}`,
            customerId: customer?._id,
          },
          value,
          fileSource,
        );

        logger.debug(
          { formId, name, value: value.name, assetId: asset._id },
          "File answer processed",
        );

        answerValue = asset.filename;
      }

      normalizedAnswers.push({
        name,
        label: form.fields.find((field) => field.name === name)!.label,
        type: form.fields.find((field) => field.name === name)!.type,
        value: answerValue,
      });
    }

    logger.debug({ formId }, "Normalized answers, creating form response");

    const response = await repositoryService.createFormResponse(form._id, {
      answers: normalizedAnswers,
      customerId: customer?._id,
      url: submissionUrl,
      ip: submissionIp ?? undefined,
      userAgent: submissionUserAgent,
    });

    logger.debug(
      { formId: form._id, responseId: response._id },
      "Successfully created form response",
    );

    await this.enqueueFormResponseHook(
      response,
      form,
      customer,
      undefined,
      request,
    );

    await this.sendEmailNotification(appData, response, form, customer);

    return Response.json(
      { success: true, responseId: response._id },
      { status: 200 },
    );
  }

  /**
   * @appApi
   * summary: Mark form responses as read
   * action: MarkFormResponsesReadActionType
   * route: responses/read
   * httpMethod: put
   * request: markFormResponsesReadActionSchema
   * response: FormResponsesReadResponse
   */
  private async processMarkFormResponsesReadRequest(
    appData: ConnectedAppData,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processMarkFormResponsesReadRequest");
    logger.debug(
      { appId: appData._id, memberId },
      "Marking form responses read",
    );

    if (!memberId) {
      throw new ConnectedAppRequestError(
        "invalid_forms_request",
        { appId: appData._id },
        400,
        "Missing user context",
      );
    }

    await markFormResponsesRead(
      appData.organizationId,
      appData._id,
      memberId,
      this.props.services,
    );

    return { success: true };
  }

  public async searchCommand(
    appData: ConnectedAppData,
    input: CommandSearchInput,
  ) {
    if (!hasPermission(input.user, "page", "update")) return [];
    if (input.type && input.type !== "forms") return [];

    const repository = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const forms = await repository.getForms({
      search: input.query,
      limit: input.limit,
      offset: 0,
    });

    if (forms.items.length === 0) return [];

    return [
      {
        id: `${appData._id}:forms`,
        labelKey: "app_forms_admin.app.pages.main.title",
        listHref: `/dashboard/forms?search=${encodeURIComponent(input.query)}`,
        items: forms.items.map((form) => ({
          id: form._id,
          title: form.name,
          href: `/dashboard/forms/edit?id=${form._id}`,
        })),
      },
    ];
  }

  protected getRepositoryService(appId: string, organizationId: string) {
    return new FormsRepositoryService(
      appId,
      organizationId,
      this.props.getDbConnection,
      this.props.services,
    );
  }

  private getClientIp(request: ApiRequest): string | null {
    return resolveClientIp(request.headers).ip;
  }

  /**
   * @appApi
   * summary: Create a form
   * action: CreateFormActionType
   * route: forms
   * httpMethod: post
   * bodyField: form
   * request: createFormActionSchema
   * response: FormModel
   */
  private async processCreateFormRequest(
    appData: ConnectedAppData,
    data: CreateFormAction,
  ) {
    const logger = this.loggerFactory("processCreateFormRequest");
    logger.debug({ appId: appData._id }, "Processing create form request");

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const isUnique = await repositoryService.checkFormNameUnique(
      data.form.name,
    );

    if (!isUnique) {
      logger.error({ name: data.form.name }, "Form name not unique");
      throw new ConnectedAppRequestError(
        "form_name_not_unique",
        { name: data.form.name },
        400,
        "Form name not unique",
      );
    }

    logger.debug({ form: data.form }, "Form validated");

    const form = await repositoryService.createForm(data.form);
    logger.debug({ formId: form._id }, "Form created");
    return form;
  }

  /**
   * @appApi
   * summary: Update a form
   * action: UpdateFormActionType
   * route: forms/{formId}
   * httpMethod: put
   * bodyField: form
   * request: updateFormActionSchema
   * response: FormModel
   */
  private async processUpdateFormRequest(
    appData: ConnectedAppData,
    data: UpdateFormAction,
  ) {
    const logger = this.loggerFactory("processUpdateFormRequest");
    logger.debug({ appId: appData._id }, "Processing update form request");

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const isUnique = await repositoryService.checkFormNameUnique(
      data.form.name,
      data.id,
    );

    if (!isUnique) {
      logger.error(
        { name: data.form.name, id: data.id },
        "Form name not unique",
      );

      throw new ConnectedAppRequestError(
        "form_name_not_unique",
        { name: data.form.name, id: data.id },
        400,
        "Form name not unique",
      );
    }

    const form = await repositoryService.updateForm(data.id, data.form);
    if (!form) {
      logger.warn({ formId: data.id }, "Form not found");
      throw new ConnectedAppRequestError(
        "form_not_found",
        { formId: data.id },
        404,
        "Form not found",
      );
    }

    logger.debug({ formId: data.id }, "Form updated");
    return form;
  }

  /**
   * @appApi
   * summary: Delete a form
   * action: DeleteFormActionType
   * route: forms/{formId}
   * httpMethod: delete
   * request: deleteFormActionSchema
   * response: boolean
   */
  private async processDeleteFormRequest(
    appData: ConnectedAppData,
    data: DeleteFormAction,
  ) {
    const logger = this.loggerFactory("processDeleteFormRequest");
    logger.debug(
      { appId: appData._id, id: data.id },
      "Processing delete form request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.deleteForm(data.id);
    if (!result) {
      logger.warn({ formId: data.id }, "Form not found");
      throw new ConnectedAppRequestError(
        "form_not_found",
        { formId: data.id },
        404,
        "Form not found",
      );
    }

    logger.debug({ formId: data.id }, "Form deleted");
    return result;
  }

  /**
   * @appApi
   * summary: List forms
   * action: GetFormsActionType
   * route: forms
   * httpMethod: get
   * request: getFormsActionSchema
   * response: FormListResponse
   */
  private async processGetFormsRequest(
    appData: ConnectedAppData,
    data: GetFormsAction,
  ) {
    const logger = this.loggerFactory("processGetFormsRequest");
    logger.debug({ appId: appData._id }, "Processing get forms request");

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.getForms(data.query);
    logger.debug(
      { forms: result.total, count: result.items.length },
      "Forms found",
    );

    return result;
  }

  /**
   * @appApi
   * summary: Get a form
   * action: GetFormByIdActionType
   * route: forms/{formId}
   * httpMethod: get
   * request: getFormByIdActionSchema
   * response: FormModel
   */
  private async processGetFormByIdRequest(
    appData: ConnectedAppData,
    data: GetFormByIdAction,
  ) {
    const logger = this.loggerFactory("processGetFormByIdRequest");
    logger.debug(
      { appId: appData._id, id: data.id },
      "Processing get form by id request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.getFormById(data.id);
    if (!result) {
      logger.warn({ formId: data.id }, "Form not found");
      throw new ConnectedAppRequestError(
        "form_not_found",
        { formId: data.id },
        404,
        "Form not found",
      );
    }

    logger.debug({ formId: data.id }, "Form found");
    return result;
  }

  /**
   * @appApi
   * summary: List form responses
   * action: GetFormResponsesActionType
   * route: responses
   * httpMethod: get
   * request: getFormResponsesActionSchema
   * response: FormResponseListResponse
   */
  private async processGetFormResponsesRequest(
    appData: ConnectedAppData,
    data: GetFormResponsesAction,
  ) {
    const logger = this.loggerFactory("processGetFormResponsesRequest");
    logger.debug(
      { appId: appData._id },
      "Processing get form responses request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.getFormResponses(data.query);
    logger.debug(
      { formResponses: result.total, count: result.items.length },
      "Form responses found",
    );

    return result;
  }

  /**
   * @appApi
   * summary: Get a form response
   * action: GetFormResponseByIdActionType
   * route: responses/{responseId}
   * httpMethod: get
   * request: getFormResponseByIdActionSchema
   * response: FormResponseModel
   */
  private async processGetFormResponseByIdRequest(
    appData: ConnectedAppData,
    data: GetFormResponseByIdAction,
  ) {
    const logger = this.loggerFactory("processGetFormResponseByIdRequest");
    logger.debug(
      { appId: appData._id, id: data.id },
      "Processing get form response by id request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.getFormResponseById(data.id);
    if (!result) {
      logger.warn({ formResponseId: data.id }, "Form response not found");
      throw new ConnectedAppRequestError(
        "form_response_not_found",
        { formResponseId: data.id },
        404,
        "Form response not found",
      );
    }

    logger.debug({ formResponseId: data.id }, "Form response found");
    return result;
  }

  /**
   * @appApi
   * summary: Update a form response
   * action: UpdateFormResponseActionType
   * route: responses/{responseId}
   * httpMethod: put
   * request: updateFormResponseActionSchema
   * response: FormResponseUpdateResponse
   * bodyField: update
   */
  private async processUpdateFormResponseRequest(
    appData: ConnectedAppData,
    data: UpdateFormResponseAction,
  ) {
    const logger = this.loggerFactory("processUpdateFormResponseRequest");
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const formResponse = await repositoryService.getFormResponseById(data.id);
    if (!formResponse) {
      logger.warn({ id: data.id }, "Form response not found");
      throw new ConnectedAppRequestError(
        "form_response_not_found",
        { id: data.id },
        404,
        "Form response not found",
      );
    }

    // Get form to check notification settings
    const form = await repositoryService.getFormById(formResponse.formId);
    if (!form) {
      logger.warn({ id: data.id }, "Form not found");
      throw new ConnectedAppRequestError(
        "form_not_found",
        { id: data.id },
        404,
        "Form not found",
      );
    }

    if (form.requireCustomerId && !data.update.customerId) {
      logger.warn({ id: data.id }, "Customer required for this form");
      throw new ConnectedAppRequestError(
        "customer_required",
        { id: data.id },
        400,
        "This form only accepts responses from identified participants. A customer must be assigned.",
      );
    }

    const schema = getFormResponseSchema(form.fields, true);
    const result = schema.safeParse(data.update.answers);
    if (!result.success) {
      logger.error({ error: result.error }, "Invalid form response");
      throw new ConnectedAppRequestError(
        "invalid_form_response",
        { id: data.id },
        400,
        result.error.message,
      );
    }

    if (
      Object.keys(result.data).some(
        (name) => !form.fields.some((field) => field.name === name),
      )
    ) {
      logger.error({ id: data.id }, "Invalid form response");
      throw new ConnectedAppRequestError(
        "invalid_form_response",
        { id: data.id },
        400,
        "Some answers are not in the form",
      );
    }

    const normalizedAnswers = Object.entries(result.data).map(
      ([name, value]) => ({
        name,
        label: form.fields.find((field) => field.name === name)!.label,
        type: form.fields.find((field) => field.name === name)!.type,
        value: value as string | boolean | string[] | null,
      }),
    );

    if (data.update.customerId) {
      const customer = await this.props.services.customersService.getCustomer(
        data.update.customerId,
      );

      if (!customer) {
        logger.warn(
          { customerId: data.update.customerId },
          "Customer not found",
        );

        throw new ConnectedAppRequestError(
          "customer_not_found",
          { customerId: data.update.customerId },
          404,
          "Customer not found",
        );
      }
    }

    return repositoryService.updateFormResponse(data.id, {
      answers: normalizedAnswers,
      customerId: data.update.customerId ?? undefined,
    });
  }

  /**
   * @appApi
   * summary: Delete a form response
   * action: DeleteFormResponseActionType
   * route: responses/{responseId}
   * httpMethod: delete
   * request: deleteFormResponseActionSchema
   * response: boolean
   */
  private async processDeleteFormResponseRequest(
    appData: ConnectedAppData,
    data: DeleteFormResponseAction,
  ) {
    const logger = this.loggerFactory("processDeleteFormResponseRequest");
    logger.debug(
      { appId: appData._id },
      "Processing delete form response request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.deleteFormResponse(data.id);
    if (!result) {
      logger.warn({ formResponseId: data.id }, "Form response not found");
      throw new ConnectedAppRequestError(
        "form_response_not_found",
        { formResponseId: data.id },
        404,
        "Form response not found",
      );
    }

    logger.debug({ formResponseId: data.id }, "Form response deleted");
    return result;
  }

  /**
   * @appApi
   * summary: Delete selected forms
   * action: DeleteSelectedFormsActionType
   * route: forms/bulk-deletions
   * httpMethod: post
   * request: deleteSelectedFormsActionSchema
   * response: number
   */
  private async processDeleteSelectedFormsRequest(
    appData: ConnectedAppData,
    data: DeleteSelectedFormsAction,
  ) {
    const logger = this.loggerFactory("processDeleteSelectedFormsRequest");
    logger.debug(
      { appId: appData._id },
      "Processing delete selected forms request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.deleteForms(data.ids);
    logger.debug({ deletedCount: result }, "Forms deleted");
    return result;
  }

  /**
   * @appApi
   * summary: Delete selected form responses
   * action: DeleteSelectedFormResponsesActionType
   * route: responses/bulk-deletions
   * httpMethod: post
   * request: deleteSelectedFormResponsesActionSchema
   * response: number
   */
  private async processDeleteSelectedFormResponsesRequest(
    appData: ConnectedAppData,
    data: DeleteSelectedFormResponsesAction,
  ) {
    const logger = this.loggerFactory(
      "processDeleteSelectedFormResponsesRequest",
    );

    logger.debug(
      { appId: appData._id },
      "Processing delete selected form responses request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.deleteFormResponses(data.ids);
    logger.debug({ deletedCount: result }, "Form responses deleted");
    return result;
  }

  /**
   * @appApi
   * summary: Reassign form responses
   * action: ReassignFormResponsesActionType
   * route: responses/reassignments
   * httpMethod: post
   * request: reassignFormResponsesActionSchema
   * response: number
   */
  private async processReassignFormResponsesRequest(
    appData: ConnectedAppData,
    data: ReassignFormResponsesAction,
  ) {
    const logger = this.loggerFactory("processReassignFormResponsesRequest");
    logger.debug(
      { appId: appData._id },
      "Processing reassign form responses request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    if (data.customerId) {
      const customer = await this.props.services.customersService.getCustomer(
        data.customerId,
      );

      if (!customer) {
        logger.warn(
          { appId: appData._id, customerId: data.customerId },
          "Customer not found",
        );

        throw new ConnectedAppRequestError(
          "customer_not_found",
          { appId: appData._id, customerId: data.customerId },
          404,
          "Customer not found",
        );
      }
    } else {
      const anyFormRequiresCustomer =
        await repositoryService.isAnyFormRequiresCustomer(data.ids);

      if (anyFormRequiresCustomer) {
        logger.warn(
          { appId: appData._id },
          "No customer id provided, but some forms require customer",
        );

        throw new ConnectedAppRequestError(
          "no_customer_id_provided",
          { appId: appData._id },
          400,
          "No customer id provided",
        );
      }
    }

    const result = await repositoryService.updateFormResponsesCustomer(
      data.ids,
      data.customerId,
    );

    logger.debug({ updatedCount: result }, "Form responses reassigned");
    return result;
  }

  /**
   * @appApi
   * summary: Set form archive state
   * action: SetFormArchivedActionType
   * route: forms/{formId}
   * httpMethod: patch
   * request: setFormArchivedActionSchema
   * response: boolean
   */
  private async processSetFormArchivedRequest(
    appData: ConnectedAppData,
    data: SetFormArchivedAction,
  ) {
    const logger = this.loggerFactory("processSetFormArchivedRequest");
    logger.debug(
      { appId: appData._id, id: data.id, isArchived: data.isArchived },
      "Processing set form archived request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    return repositoryService.setFormArchived(data.id, data.isArchived);
  }

  /**
   * @appApi
   * summary: Set archive state for forms
   * action: SetFormsArchivedActionType
   * route: forms
   * httpMethod: patch
   * request: setFormsArchivedActionSchema
   * response: number
   */
  private async processSetFormsArchivedRequest(
    appData: ConnectedAppData,
    data: SetFormsArchivedAction,
  ) {
    const logger = this.loggerFactory("processSetFormsArchivedRequest");
    logger.debug(
      { appId: appData._id, ids: data.ids, isArchived: data.isArchived },
      "Processing set forms archived request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    return repositoryService.setFormsArchived(data.ids, data.isArchived);
  }

  /**
   * @appApi
   * summary: Check form name availability
   * action: CheckFormNameUniqueActionType
   * route: forms/name-availability
   * httpMethod: get
   * request: checkFormNameUniqueActionSchema
   * response: boolean
   */
  private async processCheckFormNameUniqueRequest(
    appData: ConnectedAppData,
    data: CheckFormNameUniqueAction,
  ) {
    const logger = this.loggerFactory("processCheckFormNameUniqueRequest");
    logger.debug(
      { appId: appData._id, name: data.name, id: data.id },
      "Processing check form name uniqueness request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.checkFormNameUnique(
      data.name,
      data.id,
    );

    logger.debug(
      {
        appId: appData._id,
        name: data.name,
        id: data.id,
        result,
      },
      "Successfully checked form name uniqueness",
    );

    return result;
  }

  private async formResponseEventSource(
    formResponse: FormResponseModel,
    customer: Customer | null | undefined,
    memberId?: string,
    request?: ApiRequest,
  ): Promise<EventSource> {
    if (memberId) {
      return { actor: "member", actorId: memberId };
    }

    const cid = formResponse.customerId ?? customer?._id;
    const base = cid
      ? { actor: "customer" as const, actorId: cid }
      : { actor: "customer" as const };

    if (!request) {
      return base;
    }

    return this.props.services.connectedAppsService.attachPublicEventContext(
      base,
      request,
    );
  }

  /**
   * @appApi
   * summary: Create a form response
   * action: CreateFormResponseActionType
   * route: forms/{formId}/responses
   * httpMethod: post
   * request: createFormResponseActionSchema
   * response: FormResponseModel
   * bodyField: update
   */
  private async processCreateFormResponseRequest(
    appData: ConnectedAppData,
    data: CreateFormResponseAction,
    memberId: string,
  ) {
    const logger = this.loggerFactory("processCreateFormResponseRequest");
    logger.debug(
      { appId: appData._id },
      "Processing create form response request",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    // Get form to check notification settings
    const form = await repositoryService.getFormById(data.formId);
    if (!form) {
      logger.warn({ formId: data.formId }, "Form not found");
      throw new ConnectedAppRequestError(
        "form_not_found",
        { formId: data.formId },
        404,
        "Form not found",
      );
    }

    if (form.isArchived) {
      logger.warn(
        { formId: data.formId },
        "Form is archived, cannot add responses",
      );

      throw new ConnectedAppRequestError(
        "form_archived",
        { formId: data.formId },
        400,
        "Form is archived. No new responses can be added.",
      );
    }

    if (
      form.requireCustomerId &&
      (data.update.customerId == null ||
        String(data.update.customerId).trim() === "")
    ) {
      logger.warn({ formId: data.formId }, "Customer required for this form");
      throw new ConnectedAppRequestError(
        "customer_required",
        { formId: data.formId },
        400,
        "This form only accepts responses from identified participants. A customer must be assigned.",
      );
    }

    const schema = getFormResponseSchema(form.fields, true);
    const result = schema.safeParse(data.update.answers);
    if (!result.success) {
      logger.error({ error: result.error }, "Invalid form response");
      throw new ConnectedAppRequestError(
        "invalid_form_response",
        { formId: data.formId },
        400,
        result.error.message,
      );
    }

    if (
      Object.keys(result.data).some(
        (name) => !form.fields.some((field) => field.name === name),
      )
    ) {
      logger.error({ formId: data.formId }, "Invalid form response");
      throw new ConnectedAppRequestError(
        "invalid_form_response",
        { formId: data.formId },
        400,
        "Some answers are not in the form",
      );
    }

    const normalizedAnswers = Object.entries(result.data).map(
      ([name, value]) => ({
        name,
        label: form.fields.find((field) => field.name === name)!.label,
        type: form.fields.find((field) => field.name === name)!.type,
        value: value as string | boolean | string[] | null,
      }),
    );

    let customer: Customer | null = null;
    if (data.update.customerId) {
      customer = await this.props.services.customersService.getCustomer(
        data.update.customerId,
      );

      if (!customer) {
        logger.warn(
          { customerId: data.update.customerId },
          "Customer not found",
        );

        throw new ConnectedAppRequestError(
          "customer_not_found",
          { customerId: data.update.customerId },
          400,
          "Customer not found",
        );
      }
    } else {
      customer =
        await repositoryService.getOrCreateCustomerFromAnswers(
          normalizedAnswers,
        );
    }

    const created = await repositoryService.createFormResponse(data.formId, {
      answers: normalizedAnswers,
      customerId: customer?._id,
    });

    await this.enqueueFormResponseHook(created, form, customer, memberId);

    logger.debug(
      { formId: form._id, responseId: created._id },
      "Successfully created form response",
    );

    return created;
  }

  private async sendEmailNotification(
    appData: ConnectedAppData,
    formResponse: FormResponseModel,
    form: FormModel,
    customer?: Customer | null,
  ) {
    const logger = this.loggerFactory("sendEmailNotification");
    const locale = await getLocale();
    if (!form.notifications?.enabled) {
      logger.debug(
        { formId: form._id, responseId: formResponse._id },
        "Email notification not enabled, skipping",
      );

      return;
    }

    logger.debug(
      { formId: form._id, responseId: formResponse._id },
      "Sending email notification",
    );

    try {
      const config =
        await this.props.services.configurationService.getConfigurations(
          "booking",
          "general",
          "brand",
          "social",
          "styling",
        );

      const organization =
        await this.props.services.organizationService.getOrganization();

      if (!organization) {
        logger.error(
          { appId: appData._id, formId: form._id },
          "Organization not found",
        );

        throw new Error("Organization not found");
      }

      const member = await this.props.services.teamService.getMemberById(
        appData.memberId,
      );

      const recipientEmail =
        form.notifications.email ?? member?.email ?? config.general.email;

      if (!recipientEmail) {
        logger.debug(
          { formId: form._id },
          "No recipient email configured, skipping",
        );

        return;
      }

      const language = config.brand.language ?? "en";
      const adminUrl = getAdminUrl();
      const websiteUrl = getWebsiteUrl(organization);

      const listFormat = new Intl.ListFormat(locale, { style: "short" });
      const formatAnswerValue = async (
        value: string | boolean | string[] | null,
        fieldType: FormsFieldType,
      ) => {
        if (fieldType === "checkbox") {
          return value === true
            ? "{{checkboxText.yes}}"
            : "{{checkboxText.no}}";
        }

        if (fieldType === "multiSelect" && Array.isArray(value)) {
          return listFormat.format(value as string[]);
        }

        if (fieldType === "file" && typeof value === "string") {
          const asset =
            await this.props.services.assetsService.findAssetByFilename(value);

          const url = buildAssetUrl(websiteUrl, asset?.filename ?? value);

          const mimeType = fileNameToMimeType(url);

          if (mimeType?.startsWith("image/")) {
            return `![${value}](${url})`;
          }

          return `[${value}](${url})`;
        }

        return value;
      };

      const formattedAnswers = await Promise.all(
        formResponse.answers.map(async (a) => ({
          label: a.label,
          valueFormatted: await formatAnswerValue(a.value, a.type),
        })),
      );

      const args = await getTemplateArguments(this.props.services, {
        additionalProperties: {
          form: { name: form.name, _id: form._id },
          response: {
            _id: formResponse._id,
            createdAt: formResponse.createdAt,
            url: formResponse.url,
            ip: formResponse.ip,
            userAgent: formResponse.userAgent,
            customerId: formResponse.customerId,
            answers: formattedAnswers,
          },
        },
        config,
        adminUrl,
        websiteUrl,
        customer,
        locale: language,
      });

      const { subject, template: emailBody } = await getEmailTemplate(
        "user-notify-form-response",
        language,
        adminUrl,
        args,
        form._id,
      );

      await this.props.services.notificationService.sendEmail({
        email: {
          to: recipientEmail,
          subject,
          body: emailBody,
        },
        handledBy:
          "app_forms_admin.handlers.formResponseCreated" satisfies FormsAdminAllKeys,
        participantType: "member",
        memberId: appData.memberId,
        customerId: formResponse.customerId,
      });

      logger.debug(
        { recipientEmail, formId: form._id },
        "Form response notification email sent",
      );
    } catch (error: any) {
      logger.error(
        { error: error?.message || error?.toString() },
        "Failed to send form response notification email",
      );
      // Don't fail the response creation if email fails
    }
  }

  private async enqueueFormResponseHook(
    formResponse: FormResponseModel,
    form: FormModel,
    customer?: Customer | null,
    memberId?: string,
    request?: ApiRequest,
  ) {
    const logger = this.loggerFactory("enqueueFormResponseHook");
    // Enqueue hook for apps that want to react to form submissions
    try {
      const source = await this.formResponseEventSource(
        formResponse,
        customer,
        memberId,
        request,
      );

      await this.props.services.eventService.emit(
        FORM_RESPONSE_CREATED_EVENT_TYPE,
        {
          formResponse,
          form,
          customer,
        },
        source,
      );

      logger.debug(
        { formId: form._id, responseId: formResponse._id },
        "Form response hook enqueued",
      );
    } catch (error: any) {
      logger.error(
        { error: error?.message || error?.toString() },
        "Failed to enqueue form response hook",
      );
      // Don't fail the response creation if hook fails
    }
  }

  public async listAITools(
    _appData: ConnectedAppData,
  ): Promise<AppAIToolDefinition[]> {
    return FORMS_AI_TOOL_DEFINITIONS;
  }

  public async executeAITool(
    appData: ConnectedAppData,
    name: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    return executeFormsAiTool(name, args, {
      appData,
      repositoryService,
    });
  }

  public async listAgents(
    _appData: ConnectedAppData,
  ): Promise<AIAgentDescriptor[]> {
    return [
      {
        id: "create-form",
        label: "Create or update form",
        description: [
          "Draft and save a full form (name, fields, notifications).",
          "Omit id to create. Pass id (from list_forms or get_form) to rewrite an existing form.",
          "For small field patches prefer propose_update_form.",
          "Returns an edit link after save.",
        ].join(" "),
        auth: {
          requiredPermission: { resource: "page", action: "update" },
        },
        inputSchema: {
          type: "object",
          properties: {
            brief: { type: "string" },
            id: {
              type: "string",
              description: "Existing form id to update. Omit to create.",
            },
            name: { type: "string" },
          },
          required: ["brief"],
        },
      },
    ];
  }

  public async runAgent(
    appData: ConnectedAppData,
    agentId: string,
    input: Record<string, unknown>,
    ctx?: AIAgentRunContext,
  ): Promise<AIAgentRunResult> {
    if (agentId !== "create-form") {
      return { status: "error", message: `Unknown forms agent: ${agentId}` };
    }

    const brief = typeof input.brief === "string" ? input.brief.trim() : "";
    if (!brief) {
      return { status: "error", message: "brief is required" };
    }

    const existingId = typeof input.id === "string" ? input.id.trim() : "";
    const nameHint = typeof input.name === "string" ? input.name.trim() : "";
    const signal = ctx?.signal ?? new AbortController().signal;
    const emit =
      ctx?.onEvent ??
      ((_event: string, _data: unknown) => {
        /* no-op */
      });

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    try {
      const existing = existingId
        ? await repositoryService.getFormById(existingId)
        : null;

      if (existingId && !existing) {
        return { status: "error", message: `Form not found: ${existingId}` };
      }

      if (existing?.isArchived) {
        return {
          status: "error",
          message: "Unarchive the form before rewriting it.",
        };
      }

      const draft: FormAiDraftContext = existing
        ? {
            name: nameHint || existing.name,
            notifications: existing.notifications,
            requireCustomerId: existing.requireCustomerId,
            fields: existing.fields,
            isArchived: existing.isArchived,
          }
        : {
            ...(nameHint ? { name: nameHint } : {}),
            notifications: { enabled: true },
            requireCustomerId: false,
          };

      const generate = await runFormAiGenerate({
        appData,
        services: this.props.services,
        actionId: existing ? "custom_instruction" : "generate_form",
        instruction: brief,
        draft,
        formId: existing?._id,
        language: ctx?.language,
        signal,
        emit,
      });

      if (generate.status === "waiting_for_user") {
        return {
          status: "waiting_for_user",
          askUser: generate.askUser,
          text: generate.text,
        };
      }

      const validated = validateMergedForm(draft, generate.proposal);
      if (!validated.ok) {
        return { status: "error", message: validated.issues };
      }

      const uniqueName = await this.ensureUniqueFormName(
        repositoryService,
        validated.form.name,
        existing?._id,
      );

      if (!uniqueName) {
        return {
          status: "error",
          message: `Form name is already used: ${validated.form.name}`,
        };
      }

      const formPayload = {
        ...validated.form,
        name: uniqueName,
      };

      const parsed = formSchemaBase.safeParse(formPayload);
      if (!parsed.success) {
        return { status: "error", message: "Generated form is invalid" };
      }

      if (existing) {
        const updated = await repositoryService.updateForm(
          existing._id,
          parsed.data,
        );

        if (!updated) {
          return {
            status: "error",
            message: `Failed to update form: ${existing._id}`,
          };
        }

        return {
          status: "completed",
          id: updated._id,
          title: updated.name,
          editHref: `/dashboard/forms/edit?id=${updated._id}`,
          summary: generate.proposal.summary,
        };
      }

      const created = await repositoryService.createForm(parsed.data);

      return {
        status: "completed",
        id: created._id,
        title: created.name,
        editHref: `/dashboard/forms/edit?id=${created._id}`,
        summary: generate.proposal.summary,
      };
    } catch (error) {
      return {
        status: "error",
        message: error instanceof Error ? error.message : "Failed to save form",
      };
    }
  }

  /**
   * @appApi
   * summary: Generate a form
   * action: FormsAiGenerateActionType
   * route: ai/generate
   * httpMethod: post
   * request: formsAiGenerateActionSchema
   * response: FormAiRunResult
   */
  private async processFormsAiGenerateRequest(
    appData: ConnectedAppData,
    data: FormsAiGenerateAction,
  ) {
    const logger = this.loggerFactory("processFormsAiGenerateRequest");
    logger.debug(
      { appId: appData._id, actionId: data.actionId },
      "Processing forms AI generate request",
    );

    const rate = checkRateLimit({
      key: `forms-ai:${appData.organizationId}`,
      limit: Number(process.env.AI_RATE_LIMIT ?? 30),
      windowMs: Number(process.env.AI_RATE_WINDOW_MS ?? 60_000),
    });

    if (!rate.allowed) {
      throw new ConnectedAppRequestError(
        "forms_ai_rate_limited",
        { resetAt: rate.resetAt },
        429,
        "Forms AI rate limit exceeded",
      );
    }

    const action = getFormAiAction(data.actionId);
    if (!action) {
      throw new ConnectedAppRequestError(
        "forms_ai_unknown_action",
        { actionId: data.actionId },
        400,
        "Unknown forms AI action",
      );
    }

    const instruction =
      data.instruction?.trim() ||
      (action.id === "custom_instruction" ? "" : action.message);

    if (!instruction) {
      throw new ConnectedAppRequestError(
        "forms_ai_instruction_required",
        {},
        400,
        "Instruction is required",
      );
    }

    let language = "en";
    try {
      language = await getLocale();
    } catch {
      language = "en";
    }

    return createAppProcessStream(async ({ emit, signal }) => {
      try {
        const result = await runFormAiGenerate({
          appData,
          services: this.props.services,
          actionId: action.id,
          instruction,
          formId: data.formId,
          language,
          draft: {
            name: data.name,
            notifications: data.notifications,
            requireCustomerId: data.requireCustomerId,
            fields: data.fields,
            isArchived: data.isArchived,
          },
          signal,
          emit,
        });

        logger.debug(
          {
            appId: appData._id,
            actionId: data.actionId,
            status: result.status,
          },
          "Forms AI generate finished",
        );

        return result;
      } catch (error: any) {
        if (
          (error instanceof DOMException && error.name === "AbortError") ||
          (error instanceof Error && error.name === "AbortError") ||
          signal.aborted
        ) {
          throw error;
        }

        logger.error(
          { appId: appData._id, error: error?.message || error?.toString() },
          "Forms AI generate failed",
        );

        if (error instanceof ConnectedAppRequestError) {
          throw error;
        }

        throw new ConnectedAppRequestError(
          "forms_ai_generate_failed",
          {},
          500,
          error?.message || "Failed to generate form AI proposal",
        );
      }
    });
  }

  private async ensureUniqueFormName(
    repositoryService: FormsRepositoryService,
    name: string,
    id?: string,
  ): Promise<string | null> {
    const base = name.trim().slice(0, 64) || "New form";
    if (await repositoryService.checkFormNameUnique(base, id)) return base;

    const suffix = ` ${Date.now().toString(36)}`;
    const next = `${base.slice(0, Math.max(1, 64 - suffix.length))}${suffix}`;
    if (await repositoryService.checkFormNameUnique(next, id)) return next;

    return null;
  }
}
