import { checkRateLimit } from "@hacado/ai-core";
import { getLocale } from "@hacado/i18n/server";
import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import { resolvePlanTierFromOrganization } from "@hacado/services/billing";
import type {
  IAvoInsightMaterialProvider,
  InsightMaterialPreparationResult,
} from "@hacado/types/apps";
import {
  AIAgentDescriptor,
  AIAgentRunContext,
  AIAgentRunResult,
  AppAIToolDefinition,
  CommandSearchInput,
  ConnectedAppData,
  ConnectedAppRequestError,
  ConnectedAppUninstallResult,
  createAppProcessStream,
  DashboardNotification,
  DemoArguments,
  IAIAgentProvider,
  IAIToolsProvider,
  IAvoActionProvider,
  ICommandSearchProvider,
  ICommunicationTemplatesProvider,
  IConnectedApp,
  IConnectedAppProps,
  IDashboardNotifierApp,
  IDemoArgumentsProvider,
  IEventSubscriber,
  IPaymentLinkProvider,
  IPaymentProcessor,
  isAppProcessStream,
  IScheduled,
} from "@hacado/types/apps";
import type {
  AppInsightMaterialDefinition,
  InsightAsset,
} from "@hacado/types/avo-insights";
import {
  CollectPayment,
  PaymentIntentUpdateModel,
  PaymentLinkPayment,
  PaymentUpdateModel,
} from "@hacado/types/booking";
import {
  EventEnvelope,
  EventSource,
  GIFT_CARD_STATUS_CHANGED_EVENT_TYPE,
  GiftCardStatusChangedPayload,
  memberEventSource,
} from "@hacado/types/events";
import { AppJobRequest } from "@hacado/types/jobs";
import { TemplateTemplatesList } from "@hacado/types/templates";
import { SessionUser } from "@hacado/types/users";
import { formatAmountWithCurrency } from "@hacado/utils/currency";
import { parseJSON } from "@hacado/utils/fetch-with-json";
import { readHttpQuery } from "@hacado/utils/http-query";
import { hasPermission } from "@hacado/utils/permissions";
import { normalizeToE164 } from "@hacado/utils/phone";
import { canUseFeature } from "@hacado/utils/subscription";
import { randomBytes } from "crypto";
import { DateTime } from "luxon";
import { matchAppAdminRoute } from "../../../lib/admin-route";
import {
  parseAvoAction,
  rejectUnknownAvoAction,
} from "../../../lib/avo-action";
import { getGiftCardAiAction } from "../ai/actions";
import { runGiftCardAiGenerate } from "../ai/run";
import {
  executeGiftCardStudioAiTool,
  GIFT_CARD_STUDIO_AI_TOOL_DEFINITIONS,
} from "../ai/tools";
import { DEFAULT_MAX_AMOUNT, DEFAULT_MIN_AMOUNT } from "../const";
import { demoPurchasedGiftCard } from "../demo-arguments";
import { renderGiftCard } from "../designer/lib/render/render";
import { FieldKeyValues } from "../designer/lib/types";
import type {
  CheckDesignNameUniqueAction,
  CreatePurchasedGiftCardAction,
  DeleteDesignAction,
  DeleteDesignsAction,
  DeletePurchasedGiftCardAction,
  DesignModel,
  GetDesignByIdAction,
  GetDesignsAction,
  GetPurchasedGiftCardByIdAction,
  GetPurchasedGiftCardsAction,
  GiftCardAiGenerateAction,
  GiftCardStudioJobPayload,
  RegenerateGiftCardAssetsAction,
  ResendEmailAction,
  SetDesignArchivedAction,
  SetDesignsArchivedAction,
} from "../models";
import {
  CheckDesignNameUniqueActionType,
  CreateDesignActionType,
  CreatePurchasedGiftCardActionType,
  DeleteDesignActionType,
  DeleteDesignsActionType,
  DeletePurchasedGiftCardActionType,
  GetDesignByIdActionType,
  GetDesignsActionType,
  GetPreviewActionType,
  GetPurchasedGiftCardByIdActionType,
  GetPurchasedGiftCardsActionType,
  GetSettingsActionType,
  GiftCardAiGenerateActionType,
  MarkGiftCardStudioPurchasesReadActionType,
  PurchasedGiftCardModel,
  RegenerateGiftCardAssetsActionType,
  ResendEmailActionType,
  SetDesignArchivedActionType,
  SetDesignsArchivedActionType,
  UpdateDesignActionType,
  UpdateSettingsActionType,
} from "../models";
import * as adminSchemas from "../models/app";
import {
  GIFT_CARD_STUDIO_DESIGN_CREATED_EVENT_TYPE,
  GIFT_CARD_STUDIO_DESIGN_DELETED_EVENT_TYPE,
  GIFT_CARD_STUDIO_DESIGN_UPDATED_EVENT_TYPE,
  GIFT_CARD_STUDIO_PURCHASE_CREATED_EVENT_TYPE,
  GIFT_CARD_STUDIO_PURCHASE_DELETED_EVENT_TYPE,
} from "../models/events";
import {
  fetchPreviewPayloadSchema,
  FetchPreviewResponse,
  GetInitOptionsResponse,
  intentRequestSchema,
  purchaseRequestSchema,
} from "../models/public";
import { GiftCardStudioSettings } from "../models/settings";
import { GiftCardStudioTemplates } from "../templates";
import { GiftCardStudioAdminAllKeys } from "../translations/types";
import { GiftCardStudioJobProcessor } from "./job-processor";
import { GiftCardStudioRepositoryService } from "./repository-service";
import {
  getGiftCardStudioUnreadPurchasesBadges,
  markGiftCardStudioPurchasesRead,
} from "./unread-purchases-badge";
import { getFileName } from "./utils";

const generateGiftCardCode = () => {
  return (
    Math.random().toString(36).substring(2, 5).toUpperCase() +
    "-" +
    Math.random().toString(36).substring(2, 5).toUpperCase() +
    "-" +
    Math.random().toString(36).substring(2, 5).toUpperCase()
  );
};

const giftCardStudioAdminRoutes = [
  {
    method: "GET",
    path: "designs",
    schema: adminSchemas.getDesignsActionSchema,
    action: adminSchemas.GetDesignsActionType,
    input: "query",
  },
  {
    method: "GET",
    path: "designs/:designId",
    schema: adminSchemas.getDesignByIdActionSchema,
    action: adminSchemas.GetDesignByIdActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "designs",
    schema: adminSchemas.createDesignActionSchema,
    action: adminSchemas.CreateDesignActionType,
    input: "design",
  },
  {
    method: "PUT",
    path: "designs/:designId",
    schema: adminSchemas.updateDesignActionSchema,
    action: adminSchemas.UpdateDesignActionType,
    input: "design",
  },
  {
    method: "DELETE",
    path: "designs/:designId",
    schema: adminSchemas.deleteDesignActionSchema,
    action: adminSchemas.DeleteDesignActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "designs/bulk-deletions",
    schema: adminSchemas.deleteDesignsActionSchema,
    action: adminSchemas.DeleteDesignsActionType,
    input: "merge",
  },
  {
    method: "PATCH",
    path: "designs/:designId",
    schema: adminSchemas.setDesignArchivedActionSchema,
    action: adminSchemas.SetDesignArchivedActionType,
    input: "merge",
  },
  {
    method: "PATCH",
    path: "designs",
    schema: adminSchemas.setDesignsArchivedActionSchema,
    action: adminSchemas.SetDesignsArchivedActionType,
    input: "merge",
  },
  {
    method: "GET",
    path: "designs/name-availability",
    schema: adminSchemas.checkDesignNameUniqueActionSchema,
    action: adminSchemas.CheckDesignNameUniqueActionType,
    input: "flatQuery",
  },
  {
    method: "GET",
    path: "purchases",
    schema: adminSchemas.getPurchasedGiftCardsActionSchema,
    action: adminSchemas.GetPurchasedGiftCardsActionType,
    input: "query",
  },
  {
    method: "GET",
    path: "purchases/:purchaseId",
    schema: adminSchemas.getPurchasedGiftCardByIdActionSchema,
    action: adminSchemas.GetPurchasedGiftCardByIdActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "purchases",
    schema: adminSchemas.createPurchasedGiftCardActionSchema,
    action: adminSchemas.CreatePurchasedGiftCardActionType,
    input: "purchase",
  },
  {
    method: "DELETE",
    path: "purchases/:purchaseId",
    schema: adminSchemas.deletePurchasedGiftCardActionSchema,
    action: adminSchemas.DeletePurchasedGiftCardActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "purchases/:purchaseId/asset-generation-jobs",
    schema: adminSchemas.regenerateGiftCardAssetsActionSchema,
    action: adminSchemas.RegenerateGiftCardAssetsActionType,
    input: "merge",
  },
  {
    method: "POST",
    path: "purchases/:purchaseId/emails",
    schema: adminSchemas.resendEmailActionSchema,
    action: adminSchemas.ResendEmailActionType,
    input: "merge",
  },
  {
    method: "PUT",
    path: "purchases/read",
    schema: adminSchemas.markGiftCardStudioPurchasesReadActionSchema,
    action: adminSchemas.MarkGiftCardStudioPurchasesReadActionType,
    input: "empty",
  },
  {
    method: "POST",
    path: "previews",
    schema: adminSchemas.getPreviewActionSchema,
    action: adminSchemas.GetPreviewActionType,
    input: "merge",
  },
  {
    method: "GET",
    path: "settings",
    schema: adminSchemas.getSettingsActionSchema,
    action: adminSchemas.GetSettingsActionType,
    input: "empty",
  },
  {
    method: "PUT",
    path: "settings",
    schema: adminSchemas.updateSettingsActionSchema,
    action: adminSchemas.UpdateSettingsActionType,
    input: "merge",
  },
  {
    method: "POST",
    path: "ai/generate",
    schema: adminSchemas.giftCardAiGenerateActionSchema,
    action: adminSchemas.GiftCardAiGenerateActionType,
    input: "merge",
  },
] as const;

export class GiftCardStudioConnectedApp
  implements
    IConnectedApp,
    IScheduled,
    IDemoArgumentsProvider,
    ICommunicationTemplatesProvider,
    IDashboardNotifierApp,
    IEventSubscriber,
    ICommandSearchProvider,
    IAIToolsProvider,
    IAIAgentProvider,
    IAvoActionProvider,
    IAvoInsightMaterialProvider
{
  public getInsightMaterialAssets(
    app: ConnectedAppData,
  ): AppInsightMaterialDefinition[] {
    return [
      {
        asset: `app:${app._id}:design`,
        label: "app_gift-card-studio_admin.insights.material",
        permissions: [{ resource: "giftCard", action: "update" }],
        feature: "giftCards",
      },
    ];
  }
  public async prepareInsightMaterial(
    app: ConnectedAppData,
    input: { asset: InsightAsset; brief: string; websiteUrl: string },
    ctx: AIAgentRunContext,
  ): Promise<InsightMaterialPreparationResult> {
    if (input.asset !== `app:${app._id}:design`) {
      throw new Error("Unsupported material");
    }

    const result = await this.runAgent(
      app,
      "create-design",
      { brief: input.brief, prepareOnly: true, persist: false },
      ctx,
    );

    if (result.status === "completed") {
      const { resolvePreparedGiftCardImages } = await import(
        "./insight-materials"
      );

      result.data = await resolvePreparedGiftCardImages(
        result.data ?? {},
        this.props.services,
        input.websiteUrl,
      );
    }

    return { ...result, presentation: { kind: "image" } };
  }
  public async saveInsightMaterial(
    app: ConnectedAppData,
    asset: InsightAsset,
    data: Record<string, unknown>,
  ) {
    if (asset !== `app:${app._id}:design`) {
      throw new Error("Unsupported material");
    }

    const { designSchemaBase } = await import("../models/design");
    const design = designSchemaBase.parse({
      ...(data.design as object),
      isArchived: true,
    });

    const repo = new GiftCardStudioRepositoryService(
      app._id,
      app.organizationId,
      this.props.getDbConnection,
      this.props.services,
    );

    if (!(await repo.checkDesignNameUnique(design.name))) {
      design.name = design.name.slice(0, 48) + "-" + Date.now().toString(36);
    }

    const saved = await repo.createDesign(design);
    return {
      id: saved._id,
      editHref: "/dashboard/gift-card-studio/edit?id=" + saved._id,
    };
  }
  public async previewInsightMaterial(
    app: ConnectedAppData,
    asset: InsightAsset,
    data: Record<string, unknown>,
  ) {
    if (asset !== `app:${app._id}:design`) {
      throw new Error("Unsupported material");
    }

    const { previewPreparedGiftCard } = await import("./insight-materials");
    return {
      content: new Uint8Array(
        await previewPreparedGiftCard(data.design, this.props.services),
      ),
      contentType: "image/png",
    };
  }

  protected readonly loggerFactory: LoggerFactory;

  public async getDemoArguments(): Promise<DemoArguments> {
    return { giftCard: demoPurchasedGiftCard };
  }

  public async getCommunicationTemplates(): Promise<TemplateTemplatesList> {
    return GiftCardStudioTemplates;
  }

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "GiftCardStudioConnectedApp",
      props.organizationId,
    );
  }

  public async onEvent(
    appData: ConnectedAppData,
    envelope: EventEnvelope,
  ): Promise<void> {
    const logger = this.loggerFactory("onEvent");
    if (envelope.type !== GIFT_CARD_STATUS_CHANGED_EVENT_TYPE) {
      return;
    }

    const { ids, status } = envelope.payload as GiftCardStatusChangedPayload;
    if (status !== "active" || !ids.length) {
      return;
    }

    logger.debug(
      { appId: appData._id, ids },
      "Gift card status changed to active",
    );

    const repo = this.getRepositoryService(appData._id, appData.organizationId);

    for (const giftCardId of ids) {
      const giftCard =
        await this.props.services.giftCardsService.getGiftCard(giftCardId);

      if (!giftCard || giftCard.source?.appId !== appData._id) {
        continue;
      }

      const payment = await this.props.services.paymentsService.getPayment(
        giftCard.paymentId,
      );

      if (
        !payment ||
        payment.method !== "payment-link" ||
        payment.status !== "paid"
      ) {
        continue;
      }

      const purchased = await repo.getPurchasedGiftCardByGiftCardId(giftCardId);
      if (!purchased || purchased.cardGenerationStatus !== "pending") {
        continue;
      }

      const metadata = (giftCard.source?.metadata ?? {}) as {
        sendRecipientEmail?: boolean;
        sendCustomerEmail?: boolean;
        fulfillmentScheduled?: boolean;
      };

      if (metadata.fulfillmentScheduled) {
        continue;
      }

      const claimed =
        await this.props.services.giftCardsService.claimStudioFulfillment(
          giftCardId,
          appData._id,
        );

      if (!claimed) {
        continue;
      }

      const sendEmails = {
        recipient: !!metadata.sendRecipientEmail,
        customer: !!metadata.sendCustomerEmail,
      };

      logger.info(
        { purchasedId: purchased._id, giftCardId },
        "Scheduling gift card fulfillment after payment link paid",
      );

      await this.props.services.jobService.scheduleJob({
        type: "app",
        executeAt: "now",
        appId: appData._id,
        payload: {
          type: "generate-gift-card",
          purchasedGiftCardId: purchased._id,
          sendEmails,
        } satisfies GiftCardStudioJobPayload,
      });

      await this.props.services.jobService.scheduleJob({
        type: "app",
        executeAt: "now",
        appId: appData._id,
        payload: {
          type: "generate-invoice",
          purchasedGiftCardId: purchased._id,
          sendEmails,
        } satisfies GiftCardStudioJobPayload,
      });
    }
  }

  public async getInitialNotifications(
    appData: ConnectedAppData,
    memberId: string,
    _date?: Date,
  ): Promise<DashboardNotification[]> {
    const badges = await getGiftCardStudioUnreadPurchasesBadges(
      appData._id,
      appData.organizationId,
      memberId,
      this.props.getDbConnection,
      this.props.services,
    );

    return [
      {
        type: "gift-card-studio-unread-purchases",
        badges,
      },
    ];
  }

  public getRequiredPermissionForAdminCall(
    _appData: ConnectedAppData,
    slug: string[],
    request: Request,
  ) {
    const type = matchAppAdminRoute(
      giftCardStudioAdminRoutes,
      slug,
      request.method,
    )?.route.action;

    switch (type) {
      case GetDesignsActionType:
      case GetDesignByIdActionType:
      case CheckDesignNameUniqueActionType:
      case GetPurchasedGiftCardsActionType:
      case GetPurchasedGiftCardByIdActionType:
      case GetPreviewActionType:
      case GetSettingsActionType:
      case MarkGiftCardStudioPurchasesReadActionType:
        return { resource: "giftCard", action: "read" } as const;
      case CreatePurchasedGiftCardActionType:
        return { resource: "giftCard", action: "create" } as const;
      case DeletePurchasedGiftCardActionType:
        return { resource: "giftCard", action: "delete" } as const;
      case ResendEmailActionType:
        return { resource: "communication", action: "send" } as const;
      case UpdateSettingsActionType:
        return { resource: "settings", action: "update" } as const;
      case CreateDesignActionType:
      case UpdateDesignActionType:
      case DeleteDesignActionType:
      case DeleteDesignsActionType:
      case SetDesignArchivedActionType:
      case SetDesignsArchivedActionType:
      case RegenerateGiftCardAssetsActionType:
      case GiftCardAiGenerateActionType:
        return { resource: "giftCard", action: "update" } as const;
      default:
        return { resource: "app", action: "useCompany" } as const;
    }
  }

  public getRequiredPermissionForAvoAction(
    _appData: ConnectedAppData,
    action: string,
  ) {
    switch (action) {
      case CreatePurchasedGiftCardActionType:
        return { resource: "giftCard", action: "create" } as const;
      case CreateDesignActionType:
      case UpdateDesignActionType:
        return { resource: "giftCard", action: "update" } as const;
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
    request?: Request,
  ) {
    const schema = {
      [CreateDesignActionType]: adminSchemas.createDesignActionSchema,
      [UpdateDesignActionType]: adminSchemas.updateDesignActionSchema,
      [CreatePurchasedGiftCardActionType]:
        adminSchemas.createPurchasedGiftCardActionSchema,
    }[action];

    if (!schema) rejectUnknownAvoAction(action);

    const data = parseAvoAction(
      schema,
      payload,
      "invalid_gift_card_studio_request",
    );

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
    request: Request,
    user: SessionUser,
  ) {
    const match = matchAppAdminRoute(
      giftCardStudioAdminRoutes,
      slug,
      request.method,
    );

    if (!match) return undefined;

    const { route, params } = match;
    const id = params.designId ?? params.purchaseId;
    let input: unknown;
    if (route.input === "query" || route.input === "flatQuery") {
      const query = readHttpQuery(
        request,
        ["sort", "isArchived", "priorityIds", "designId", "customerId"],
        { booleanArrayFields: ["isArchived"] },
      );

      input = route.input === "query" ? { query } : query;
    } else if (route.input === "params") input = { id };
    else if (route.input === "empty") input = {};
    else {
      const body: unknown = parseJSON(await request.text());
      if (route.input === "design") {
        input = { ...(id ? { id } : {}), design: body };
      } else if (route.input === "purchase") input = { purchase: body };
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
        "invalid_gift_card_studio_request",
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
    _request: unknown,
    user: SessionUser,
  ) {
    const logger = this.loggerFactory("admin");
    logger.debug(
      { appId: appData._id, type: type },
      "Processing Gift Card Studio request",
    );

    const memberId = user?.memberId;
    const repo = this.getRepositoryService(appData._id, appData.organizationId);
    switch (type) {
      case CreateDesignActionType:
        logger.debug({ designName: data.design?.name }, "Create design");
        return this.processCreateDesign(appData, data, repo, memberId);
      case UpdateDesignActionType:
        logger.debug(
          { id: data.id, designName: data.design?.name },
          "Update design",
        );

        return this.processUpdateDesign(appData, data, repo, memberId);
      case DeleteDesignActionType:
        logger.debug({ id: data.id }, "Delete design");
        return this.processDeleteDesign(appData, data, repo, memberId);
      case DeleteDesignsActionType:
        logger.debug({ ids: data.ids }, "Delete designs");
        return this.processDeleteDesigns(appData, data, repo, memberId);
      case SetDesignArchivedActionType:
        logger.debug(
          { id: data.id, isArchived: data.isArchived },
          "Set design public",
        );

        return this.processSetDesignArchived(appData, data, repo, memberId);
      case SetDesignsArchivedActionType:
        logger.debug(
          { ids: data.ids, isArchived: data.isArchived },
          "Set designs archived",
        );

        return this.processSetDesignsArchived(appData, data, repo, memberId);
      case GetDesignsActionType:
        logger.debug("Get designs");
        return this.processGetDesigns(data, repo);
      case GetDesignByIdActionType:
        logger.debug({ id: data.id }, "Get design by id");
        return this.processGetDesignById(data, repo);
      case CheckDesignNameUniqueActionType:
        logger.debug(
          { name: data.name, excludeId: data.id },
          "Check design name unique",
        );

        return this.processCheckDesignNameUnique(data, repo);
      case GetPurchasedGiftCardsActionType:
        logger.debug("Get purchased gift cards");
        return this.processGetPurchasedGiftCards(data, repo);
      case GetPurchasedGiftCardByIdActionType:
        logger.debug({ id: data.id }, "Get purchased gift card by id");
        return this.processGetPurchasedGiftCardById(data, repo);
      case CreatePurchasedGiftCardActionType:
        logger.debug(
          {
            designId: data.purchase?.designId,
            amount: data.purchase?.amountPurchased,
          },
          "Create purchased gift card",
        );

        return this.processCreatePurchasedGiftCard(
          appData,
          data,
          repo,
          memberId,
        );
      case RegenerateGiftCardAssetsActionType:
        logger.debug(
          {
            id: data.id,
            assetType: data.assetType,
          },
          "Regenerate gift card assets",
        );

        return this.processRegenerateGiftCardAssets(
          appData,
          data as RegenerateGiftCardAssetsAction,
        );
      case GetPreviewActionType:
        logger.debug({ designId: data.designId }, "Get preview");
        return this.processGetPreview(appData, data, repo);
      case GetSettingsActionType:
        logger.debug("Get settings");
        return this.processGetSettings(appData);
      case UpdateSettingsActionType:
        logger.debug("Update settings");
        return this.processUpdateSettings(appData, data);
      case DeletePurchasedGiftCardActionType:
        logger.debug({ id: data.id }, "Delete purchased gift card");
        return this.processDeletePurchasedGiftCard(
          appData,
          data,
          repo,
          memberId,
        );
      case MarkGiftCardStudioPurchasesReadActionType:
        return this.processMarkPurchasesReadRequest(appData, memberId);
      case ResendEmailActionType:
        logger.debug(
          { id: data.id, participantType: data.participantType },
          "Resend email to customer",
        );

        return this.processResendEmail(appData, data, repo);
      case GiftCardAiGenerateActionType:
        return this.processGiftCardAiGenerateRequest(appData, data);
      default:
        logger.warn({ type: (data as any).type }, "Unknown request type");
        return null;
    }
  }

  /**
   * @appApi
   * summary: Generate a gift card design with AI
   * action: GiftCardAiGenerateActionType
   * route: ai/generate
   * httpMethod: post
   * request: giftCardAiGenerateActionSchema
   * response: "GiftCardAiRunResult"
   */
  private processGiftCardAiGenerateRequest(
    appData: ConnectedAppData,
    data: GiftCardAiGenerateAction,
  ) {
    const logger = this.loggerFactory("processGiftCardAiGenerateRequest");
    logger.debug(
      { appId: appData._id, actionId: data.actionId },
      "Processing gift card AI generate request",
    );

    const rate = checkRateLimit({
      key: `gift-card-ai:${appData.organizationId}`,
      limit: Number(process.env.AI_RATE_LIMIT ?? 30),
      windowMs: Number(process.env.AI_RATE_WINDOW_MS ?? 60_000),
    });

    if (!rate.allowed) {
      throw new ConnectedAppRequestError(
        "gift_card_ai_rate_limited",
        { resetAt: rate.resetAt },
        429,
        "Gift card AI rate limit exceeded",
      );
    }

    const action = getGiftCardAiAction(data.actionId);
    if (!action) {
      throw new ConnectedAppRequestError(
        "gift_card_ai_unknown_action",
        { actionId: data.actionId },
        400,
        "Unknown gift card AI action",
      );
    }

    const instruction =
      data.instruction?.trim() ||
      (action.id === "custom_instruction" ? "" : action.message);

    if (!instruction) {
      throw new ConnectedAppRequestError(
        "gift_card_ai_instruction_required",
        {},
        400,
        "Instruction is required",
      );
    }

    return createAppProcessStream(async ({ emit, signal }) => {
      try {
        const result = await runGiftCardAiGenerate({
          appData,
          services: this.props.services,
          actionId: action.id,
          instruction,
          designId: data.designId,
          context: {
            design: data.design,
            selectionIds: data.selectionIds,
            currentName: data.currentName,
            needsDesignName: data.needsDesignName,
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
          "Gift card AI generate finished",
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
          "Gift card AI generate failed",
        );

        if (error instanceof ConnectedAppRequestError) {
          throw error;
        }

        throw new ConnectedAppRequestError(
          "gift_card_ai_generate_failed",
          { message: error?.message || String(error) },
          500,
          "Gift card AI generate failed",
        );
      }
    });
  }

  public async install(appData: ConnectedAppData): Promise<void> {
    const logger = this.loggerFactory("install");
    logger.debug({ appId: appData._id }, "Installing Gift Card Studio");

    const repo = this.getRepositoryService(appData._id, appData.organizationId);
    await repo.install();

    const currentSettings = (appData.data as GiftCardStudioSettings) ?? {};
    const nextSettings: GiftCardStudioSettings = {
      notifyOwnerOnPurchase: currentSettings.notifyOwnerOnPurchase ?? false,
      emailTemplateIdToPurchaser: currentSettings.emailTemplateIdToPurchaser,
      emailTemplateIdToRecipient: currentSettings.emailTemplateIdToRecipient,
      expirationMonths: currentSettings.expirationMonths,
      minAmount: currentSettings.minAmount ?? DEFAULT_MIN_AMOUNT,
      maxAmount: currentSettings.maxAmount ?? DEFAULT_MAX_AMOUNT,
    };

    await this.props.update({
      data: nextSettings,
    });

    logger.info(
      { appId: appData._id },
      "Gift Card Studio installed with built-in email defaults",
    );
  }

  public async unInstall(
    appData: ConnectedAppData,
  ): Promise<ConnectedAppUninstallResult> {
    const logger = this.loggerFactory("unInstall");
    logger.debug({ appId: appData._id }, "Uninstalling Gift Card Studio");

    const repo = this.getRepositoryService(appData._id, appData.organizationId);
    const hasPurchases = await repo.hasPurchases();
    if (hasPurchases) {
      logger.warn(
        { appId: appData._id },
        "Cannot uninstall Gift Card Studio: purchases exist",
      );

      return {
        success: false,
        code: "cannot_uninstall_gift_card_has_purchases",
        error: {
          key: "app_gift-card-studio_admin.app.uninstallError.has_purchases" satisfies GiftCardStudioAdminAllKeys,
        },
      };
    }

    await repo.unInstall();
    logger.info({ appId: appData._id }, "Gift Card Studio uninstalled");
    return { success: true, code: "ok" };
  }

  public async processAppCall(
    appData: ConnectedAppData,
    slug: string[],
    request: Request,
  ): Promise<Response> {
    const logger = this.loggerFactory("processAppCall");
    logger.debug({ appId: appData._id, slug }, "Processing app call");

    if (slug[0] === "preview" && request.method === "POST") {
      return this.handlePreviewRequest(appData, request);
    }

    if (slug[0] === "intent" && request.method === "POST") {
      return this.handleIntentRequest(appData, request);
    }

    if (slug[0] === "purchase" && request.method === "POST") {
      return this.handlePurchaseRequest(appData, request);
    }

    if (slug[0] === "init-options" && request.method === "GET") {
      logger.debug("Getting init options");
      const designs = await this.getRepositoryService(
        appData._id,
        appData.organizationId,
      ).getDesigns({
        limit: undefined,
        sort: [{ id: "createdAt", desc: true }],
        isArchived: [false],
      });

      const settings = (appData.data as GiftCardStudioSettings) ?? {};
      const response: GetInitOptionsResponse = {
        designs: designs.items.map((design) => ({
          _id: design._id,
          name: design.name,
        })),
        amountLimits: {
          minAmount: settings.minAmount ?? DEFAULT_MIN_AMOUNT,
          maxAmount: settings.maxAmount ?? DEFAULT_MAX_AMOUNT,
        },
      };

      logger.debug(
        { designs: designs.items.length, amountLimits: response.amountLimits },
        "Init options got",
      );

      return Response.json(response);
    }

    return Response.json(
      { success: false, code: "not_found", error: "Not found" },
      { status: 404 },
    );
  }

  public async processJob(
    appData: ConnectedAppData,
    jobData: AppJobRequest<GiftCardStudioJobPayload>,
  ): Promise<void> {
    const logger = this.loggerFactory("processJob");
    logger.debug(
      { appId: appData._id, jobData },
      "Processing Gift Card Studio job",
    );

    const repo = this.getRepositoryService(appData._id, appData.organizationId);
    const jobProcessor = new GiftCardStudioJobProcessor(
      appData.organizationId,
      this.props.services,
      repo,
    );

    await jobProcessor.processJob(appData, jobData);

    logger.info(
      { appId: appData._id, jobData },
      "Successfully processed Gift Card Studio job",
    );
  }

  public async searchCommand(
    appData: ConnectedAppData,
    input: CommandSearchInput,
  ) {
    const type = input.type;
    if (
      type &&
      type !== "gift-card-studio" &&
      type !== "gift-card-designs" &&
      type !== "gift-card-purchases"
    ) {
      return [];
    }

    const canUpdate = hasPermission(input.user, "giftCard", "update");
    const canRead = hasPermission(input.user, "giftCard", "read");
    const wantDesigns = canUpdate && type !== "gift-card-purchases";
    const wantPurchases = canRead && type !== "gift-card-designs";
    if (!wantDesigns && !wantPurchases) return [];

    const repository = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const [designs, purchases] = await Promise.all([
      wantDesigns
        ? repository.getDesigns({
            search: input.query,
            limit: input.limit,
            offset: 0,
            isArchived: [false],
          })
        : Promise.resolve({ items: [] }),
      wantPurchases
        ? repository.getPurchasedGiftCards({
            search: input.query,
            limit: input.limit,
            offset: 0,
          })
        : Promise.resolve({ items: [] }),
    ]);

    const groups = [];

    if (designs.items.length > 0) {
      groups.push({
        id: `${appData._id}:gift-card-designs`,
        labelKey: "app_gift-card-studio_admin.app.pages.main.title",
        listHref: `/dashboard/gift-card-studio?search=${encodeURIComponent(input.query)}`,
        items: designs.items.map((design) => ({
          id: design._id,
          title: design.name,
          href: `/dashboard/gift-card-studio/edit?id=${design._id}`,
        })),
      });
    }

    if (purchases.items.length > 0) {
      groups.push({
        id: `${appData._id}:gift-card-purchases`,
        labelKey: "app_gift-card-studio_admin.app.pages.purchases.title",
        listHref: `/dashboard/gift-card-studio/purchases?search=${encodeURIComponent(input.query)}`,
        items: purchases.items.map((purchase) => ({
          id: purchase._id,
          title:
            purchase.giftCardCode || purchase.toName || purchase.customer?.name,
          subtitle: [purchase.designName, purchase.customer?.name]
            .filter(Boolean)
            .join(" · "),
          href: `/dashboard/gift-card-studio/purchases?search=${encodeURIComponent(purchase.giftCardCode || input.query)}`,
          image: personImage(
            purchase.customer?.name,
            purchase.customer?.avatar,
          ),
        })),
      });
    }

    return groups;
  }

  private getRepositoryService(appId: string, organizationId: string) {
    return new GiftCardStudioRepositoryService(
      appId,
      organizationId,
      this.props.getDbConnection,
      this.props.services,
    );
  }

  private adminEventSource(memberId?: string): EventSource {
    return memberId ? memberEventSource(memberId) : { actor: "member" };
  }

  private async emitGiftCardStudioEvent(
    type: string,
    payload: unknown,
    source: EventSource,
  ) {
    const logger = this.loggerFactory("emitGiftCardStudioEvent");
    try {
      await this.props.services.eventService.emit(type, payload, source);
    } catch (error: unknown) {
      logger.error(
        {
          type,
          error: error instanceof Error ? error.message : String(error),
        },
        "Failed to emit gift card studio event",
      );
    }
  }

  private async emitPurchaseCreated(
    appData: ConnectedAppData,
    purchased: PurchasedGiftCardModel,
    designName: string,
    details: {
      giftCardCode: string;
      customerName?: string;
      customerEmail?: string;
    },
    source: EventSource,
  ) {
    await this.emitGiftCardStudioEvent(
      GIFT_CARD_STUDIO_PURCHASE_CREATED_EVENT_TYPE,
      {
        appId: appData._id,
        purchase: {
          _id: purchased._id,
          designId: purchased.designId,
          designName,
          amountPurchased: purchased.amountPurchased,
          giftCardCode: details.giftCardCode,
          customerName: details.customerName,
          customerEmail: details.customerEmail,
          recipientName: purchased.toName,
          recipientEmail: purchased.toEmail,
        },
      },
      source,
    );
  }

  /**
   * @appApi
   * summary: Mark purchases read
   * action: MarkGiftCardStudioPurchasesReadActionType
   * route: purchases/read
   * httpMethod: put
   * request: markGiftCardStudioPurchasesReadActionSchema
   * response: "GiftCardStudioSuccessResponse"
   */
  private async processMarkPurchasesReadRequest(
    appData: ConnectedAppData,
    memberId?: string,
  ) {
    if (!memberId) {
      throw new ConnectedAppRequestError(
        "invalid_gift_card_studio_request",
        { appId: appData._id },
        400,
        "Missing user context",
      );
    }

    await markGiftCardStudioPurchasesRead(
      appData.organizationId,
      appData._id,
      memberId,
      this.props.services,
    );

    return { success: true };
  }

  /**
   * @appApi
   * summary: List designs
   * action: GetDesignsActionType
   * route: designs
   * httpMethod: get
   * request: getDesignsActionSchema
   * response: "DesignListResponse"
   */
  private async processGetDesigns(
    data: GetDesignsAction,
    repo: GiftCardStudioRepositoryService,
  ) {
    return repo.getDesigns(data.query);
  }

  /**
   * @appApi
   * summary: Get a design
   * action: GetDesignByIdActionType
   * route: designs/{designId}
   * httpMethod: get
   * request: getDesignByIdActionSchema
   * response: "DesignResponse"
   */
  private async processGetDesignById(
    data: GetDesignByIdAction,
    repo: GiftCardStudioRepositoryService,
  ) {
    return repo.getDesignById(data.id);
  }

  /**
   * @appApi
   * summary: Check a design name
   * action: CheckDesignNameUniqueActionType
   * route: designs/name-availability
   * httpMethod: get
   * request: checkDesignNameUniqueActionSchema
   * response: "boolean"
   */
  private async processCheckDesignNameUnique(
    data: CheckDesignNameUniqueAction,
    repo: GiftCardStudioRepositoryService,
  ) {
    return repo.checkDesignNameUnique(data.name, data.id);
  }

  /**
   * @appApi
   * summary: List purchased gift cards
   * action: GetPurchasedGiftCardsActionType
   * route: purchases
   * httpMethod: get
   * request: getPurchasedGiftCardsActionSchema
   * response: "PurchasedGiftCardListResponse"
   */
  private async processGetPurchasedGiftCards(
    data: GetPurchasedGiftCardsAction,
    repo: GiftCardStudioRepositoryService,
  ) {
    return repo.getPurchasedGiftCards(data.query);
  }

  /**
   * @appApi
   * summary: Get a purchased gift card
   * action: GetPurchasedGiftCardByIdActionType
   * route: purchases/{purchaseId}
   * httpMethod: get
   * request: getPurchasedGiftCardByIdActionSchema
   * response: "PurchasedGiftCardResponse"
   */
  private async processGetPurchasedGiftCardById(
    data: GetPurchasedGiftCardByIdAction,
    repo: GiftCardStudioRepositoryService,
  ) {
    return repo.getPurchasedGiftCardById(data.id);
  }

  /**
   * @appApi
   * summary: Get settings
   * action: GetSettingsActionType
   * route: settings
   * httpMethod: get
   * request: getSettingsActionSchema
   * response: "GiftCardStudioSettingsResponse"
   */
  private async processGetSettings(appData: ConnectedAppData) {
    return (appData.data as GiftCardStudioSettings) ?? {};
  }

  /**
   * @appApi
   * summary: Create a design
   * action: CreateDesignActionType
   * route: designs
   * httpMethod: post
   * bodyField: design
   * request: createDesignActionSchema
   * response: "DesignModel"
   */
  private async processCreateDesign(
    appData: ConnectedAppData,
    data: { design: any },
    repo: GiftCardStudioRepositoryService,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processCreateDesign");
    const isUnique = await repo.checkDesignNameUnique(data.design.name);
    if (!isUnique) {
      logger.warn({ name: data.design.name }, "Design name not unique");
      throw new ConnectedAppRequestError(
        "design_name_not_unique",
        { name: data.design.name },
        400,
        "Design name not unique",
      );
    }

    const created = await repo.createDesign(data.design);
    logger.info(
      { designId: (created as { _id: string })?._id, name: data.design.name },
      "Design created",
    );

    await this.emitGiftCardStudioEvent(
      GIFT_CARD_STUDIO_DESIGN_CREATED_EVENT_TYPE,
      {
        appId: appData._id,
        design: { _id: created._id, name: created.name },
      },
      this.adminEventSource(memberId),
    );

    return created;
  }

  /**
   * @appApi
   * summary: Update a design
   * action: UpdateDesignActionType
   * route: designs/{designId}
   * httpMethod: put
   * bodyField: design
   * request: updateDesignActionSchema
   * response: "DesignModel"
   */
  private async processUpdateDesign(
    appData: ConnectedAppData,
    data: { id: string; design: any },
    repo: GiftCardStudioRepositoryService,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processUpdateDesign");
    const isUnique = await repo.checkDesignNameUnique(
      data.design.name,
      data.id,
    );

    if (!isUnique) {
      logger.warn(
        { name: data.design.name, id: data.id },
        "Design name not unique",
      );

      throw new ConnectedAppRequestError(
        "design_name_not_unique",
        { name: data.design.name, id: data.id },
        400,
        "Design name not unique",
      );
    }

    const updated = await repo.updateDesign(data.id, data.design);
    if (!updated) {
      logger.warn({ id: data.id }, "Design not found for update");
      throw new ConnectedAppRequestError(
        "design_not_found",
        { id: data.id },
        404,
        "Design not found",
      );
    }

    logger.info({ id: data.id, name: data.design.name }, "Design updated");
    await this.emitGiftCardStudioEvent(
      GIFT_CARD_STUDIO_DESIGN_UPDATED_EVENT_TYPE,
      {
        appId: appData._id,
        design: { _id: updated._id, name: updated.name },
      },
      this.adminEventSource(memberId),
    );

    return updated;
  }

  /**
   * @appApi
   * summary: Delete a design
   * action: DeleteDesignActionType
   * route: designs/{designId}
   * httpMethod: delete
   * request: deleteDesignActionSchema
   * response: "boolean"
   */
  private async processDeleteDesign(
    appData: ConnectedAppData,
    data: DeleteDesignAction,
    repo: GiftCardStudioRepositoryService,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processDeleteDesign");
    const existing = await repo.getDesignById(data.id);
    const deleted = await repo.deleteDesign(data.id);
    if (!deleted) {
      logger.warn({ id: data.id }, "Design not found or has purchases");
      throw new ConnectedAppRequestError(
        "design_not_found_or_has_purchases",
        { id: data.id },
        404,
        "Design not found or has purchases",
      );
    }

    logger.info({ id: data.id }, "Design deleted");
    await this.emitGiftCardStudioEvent(
      GIFT_CARD_STUDIO_DESIGN_DELETED_EVENT_TYPE,
      {
        appId: appData._id,
        designId: data.id,
        designName: existing?.name,
      },
      this.adminEventSource(memberId),
    );

    return deleted;
  }

  /**
   * @appApi
   * summary: Delete designs
   * action: DeleteDesignsActionType
   * route: designs/bulk-deletions
   * httpMethod: post
   * request: deleteDesignsActionSchema
   * response: "boolean"
   */
  private async processDeleteDesigns(
    appData: ConnectedAppData,
    data: DeleteDesignsAction,
    repo: GiftCardStudioRepositoryService,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processDeleteDesigns");
    const designs = await Promise.all(
      data.ids.map((id) => repo.getDesignById(id)),
    );

    const deleted = await repo.deleteDesigns(data.ids);
    if (!deleted) {
      logger.warn({ ids: data.ids }, "Designs not found or have purchases");
      throw new ConnectedAppRequestError(
        "designs_not_found_or_have_purchases",
        { ids: data.ids },
        404,
        "Designs not found or have purchases",
      );
    }

    logger.info({ ids: data.ids }, "Designs deleted");
    const source = this.adminEventSource(memberId);
    for (const design of designs) {
      if (!design) continue;

      await this.emitGiftCardStudioEvent(
        GIFT_CARD_STUDIO_DESIGN_DELETED_EVENT_TYPE,
        {
          appId: appData._id,
          designId: design._id,
          designName: design.name,
        },
        source,
      );
    }

    return deleted;
  }

  /**
   * @appApi
   * summary: Archive or restore a design
   * action: SetDesignArchivedActionType
   * route: designs/{designId}
   * httpMethod: patch
   * request: setDesignArchivedActionSchema
   * response: "boolean"
   */
  private async processSetDesignArchived(
    appData: ConnectedAppData,
    data: SetDesignArchivedAction,
    repo: GiftCardStudioRepositoryService,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processSetDesignArchived");
    const ok = await repo.setDesignArchived(data.id, data.isArchived);
    if (!ok) {
      logger.warn({ id: data.id }, "Design not found for set public");
      throw new ConnectedAppRequestError(
        "design_not_found",
        { id: data.id },
        404,
        "Design not found",
      );
    }

    const updated = await repo.getDesignById(data.id);
    if (updated) {
      await this.emitGiftCardStudioEvent(
        GIFT_CARD_STUDIO_DESIGN_UPDATED_EVENT_TYPE,
        {
          appId: appData._id,
          design: { _id: updated._id, name: updated.name },
        },
        this.adminEventSource(memberId),
      );
    }

    logger.info(
      { id: data.id, isArchived: data.isArchived },
      "Design visibility updated",
    );

    return ok;
  }

  /**
   * @appApi
   * summary: Archive or restore designs
   * action: SetDesignsArchivedActionType
   * route: designs
   * httpMethod: patch
   * request: setDesignsArchivedActionSchema
   * response: "boolean"
   */
  private async processSetDesignsArchived(
    appData: ConnectedAppData,
    data: SetDesignsArchivedAction,
    repo: GiftCardStudioRepositoryService,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processSetDesignsArchived");
    const ok = await repo.setDesignsArchived(data.ids, data.isArchived);
    if (!ok) {
      logger.warn({ ids: data.ids }, "Designs not found for set public");
      throw new ConnectedAppRequestError(
        "designs_not_found",
        { ids: data.ids },
        404,
        "Designs not found",
      );
    }

    const source = this.adminEventSource(memberId);
    for (const id of data.ids) {
      const updated = await repo.getDesignById(id);
      if (!updated) continue;

      await this.emitGiftCardStudioEvent(
        GIFT_CARD_STUDIO_DESIGN_UPDATED_EVENT_TYPE,
        {
          appId: appData._id,
          design: { _id: updated._id, name: updated.name },
        },
        source,
      );
    }

    logger.info(
      { ids: data.ids, isArchived: data.isArchived },
      "Designs archived updated",
    );

    return ok;
  }

  private async assertPurchaseSmsConsent(purchase: {
    customerId: string;
    to?: string;
    smsConsent?: boolean;
  }) {
    const customer = await this.props.services.customersService.getCustomer(
      purchase.customerId,
    );

    if (!customer) {
      throw new ConnectedAppRequestError(
        "customer_not_found",
        {},
        404,
        "Customer not found",
      );
    }

    const allowed = [customer.phone, ...(customer.knownPhones ?? [])]
      .map((phone) => normalizeToE164(phone ?? ""))
      .filter((phone): phone is string => Boolean(phone));

    const phone = purchase.to ? normalizeToE164(purchase.to) : null;
    if (!phone || !allowed.includes(phone)) {
      throw new ConnectedAppRequestError(
        "phone_not_found",
        {},
        400,
        "Phone does not belong to this customer",
      );
    }

    if (purchase.smsConsent) {
      await this.props.services.smsConsentService.recordCustomerSmsConsent({
        phone,
        consented: true,
        source: "owner_attested",
      });
    }

    const hasConsent =
      await this.props.services.smsConsentService.hasActiveCustomerSmsConsent(
        phone,
      );

    if (!hasConsent) {
      throw new ConnectedAppRequestError(
        "sms_consent_required",
        {},
        400,
        "SMS consent is required",
      );
    }
  }

  /**
   * @appApi
   * summary: Create a purchased gift card
   * action: CreatePurchasedGiftCardActionType
   * route: purchases
   * httpMethod: post
   * bodyField: purchase
   * request: createPurchasedGiftCardActionSchema
   * response: "PurchasedGiftCardResponse"
   */
  private async processCreatePurchasedGiftCard(
    appData: ConnectedAppData,
    { purchase }: CreatePurchasedGiftCardAction,
    repo: GiftCardStudioRepositoryService,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processCreatePurchasedGiftCard");
    const settings = (appData.data as GiftCardStudioSettings) ?? {};
    const minAmount = settings.minAmount ?? DEFAULT_MIN_AMOUNT;
    const maxAmount = settings.maxAmount ?? DEFAULT_MAX_AMOUNT;
    if (purchase.amountPurchased < minAmount) {
      throw new ConnectedAppRequestError(
        "amount_purchased_too_low",
        { amount: purchase.amountPurchased },
        400,
        "Amount purchased is too low",
      );
    }

    if (purchase.amountPurchased > maxAmount) {
      throw new ConnectedAppRequestError(
        "amount_purchased_too_high",
        { amount: purchase.amountPurchased },
        400,
        "Amount purchased is too high",
      );
    }

    logger.debug({ purchase }, "Creating purchased gift card");

    const code = await this.generateUniqueGiftCardCode();
    const paymentSource = this.adminEventSource(memberId);
    const customerSource = {
      actor: "customer" as const,
      actorId: purchase.customerId,
    };

    const isPaymentLink = purchase.paymentType === "payment-link";

    let payment;
    if (isPaymentLink) {
      if (!purchase.paymentLinkAppId) {
        throw new ConnectedAppRequestError(
          "payment_link_app_required",
          {},
          400,
          "Payment link app is required",
        );
      }

      if (purchase.channel === "sms" && purchase.to) {
        await this.assertPurchaseSmsConsent(purchase);
      }

      const paymentLinkApps =
        await this.props.services.connectedAppsService.getAppsByScope(
          "payment-link",
        );

      const paymentLinkApp = paymentLinkApps.find(
        (app) => app._id === purchase.paymentLinkAppId,
      );

      if (!paymentLinkApp) {
        throw new ConnectedAppRequestError(
          "payment_link_app_not_found",
          { paymentLinkAppId: purchase.paymentLinkAppId },
          404,
          "Payment link app not found",
        );
      }

      const publicId = randomBytes(16).toString("hex");
      const paymentUpdateModel: PaymentUpdateModel = {
        amount: purchase.amountPurchased,
        status: "pending",
        method: "payment-link",
        paidAt: undefined,
        createdAt: new Date(),
        customerId: purchase.customerId,
        description: "descriptions.giftCard",
        type: "payment",
        appId: paymentLinkApp._id,
        appName: paymentLinkApp.name,
        publicId,
        ...(memberId ? { createdByMemberId: memberId } : {}),
      };

      const { app, service } =
        await this.props.services.connectedAppsService.getAppService<IPaymentLinkProvider>(
          paymentLinkApp._id,
        );

      if (typeof service.createPaymentLink !== "function") {
        throw new ConnectedAppRequestError(
          "payment_link_unsupported",
          { appId: paymentLinkApp._id },
          400,
          "App does not support payment links",
        );
      }

      const needsSend =
        (purchase.channel === "email" || purchase.channel === "sms") &&
        !!purchase.to;

      if (needsSend && typeof service.sendPaymentLink !== "function") {
        throw new ConnectedAppRequestError(
          "payment_link_send_unsupported",
          { appId: paymentLinkApp._id },
          400,
          "App does not support sending payment links",
        );
      }

      payment = await this.props.services.paymentsService.createPayment(
        paymentUpdateModel,
        paymentSource,
      );

      try {
        await service.createPaymentLink(app, {
          amount: payment.amount,
          customerId: payment.customerId,
          description: payment.description,
          type: payment.type,
          paymentId: payment._id,
        });
      } catch (error) {
        await this.props.services.paymentsService.deletePayment(
          payment._id,
          paymentSource,
        );

        throw error;
      }

      if (needsSend) {
        await service.sendPaymentLink!(app, payment, {
          channel: purchase.channel as "email" | "sms",
          to: purchase.to!,
        });

        payment = await this.props.services.paymentsService.updatePayment(
          payment._id,
          purchase.channel === "email"
            ? ({ sentToEmail: purchase.to } as Partial<PaymentLinkPayment>)
            : ({ sentToPhone: purchase.to } as Partial<PaymentLinkPayment>),
          paymentSource,
        );
      }
    } else {
      const inPersonMethod =
        purchase.paymentType === "in-person-card" ? "in-person-card" : "cash";

      payment = await this.props.services.paymentsService.createPayment(
        {
          amount: purchase.amountPurchased,
          status: "paid",
          paidAt: new Date(),
          customerId: purchase.customerId,
          description: "giftCard",
          type: "payment",
          method: inPersonMethod,
        },
        customerSource,
      );
    }

    logger.debug(
      {
        paymentId: payment._id,
        method: purchase.paymentType,
        amount: purchase.amountPurchased,
      },
      "Payment created",
    );

    const giftCard = await this.props.services.giftCardsService.createGiftCard(
      {
        code,
        amount: purchase.amountPurchased,
        customerId: purchase.customerId,
        paymentId: payment._id,
        expiresAt: settings.expirationMonths
          ? DateTime.now()
              .plus({ months: settings.expirationMonths })
              .endOf("day")
              .toJSDate()
          : undefined,
        source: {
          appName: appData.name,
          appId: appData._id,
          metadata: {
            sendRecipientEmail: purchase.sendRecipientEmail ?? false,
            sendCustomerEmail: purchase.sendCustomerEmail ?? false,
            fulfillmentScheduled: false,
          },
        },
      },
      customerSource,
    );

    logger.debug(
      { giftCardId: giftCard._id, code, amount: purchase.amountPurchased },
      "Gift card created",
    );

    const design = await repo.getDesignById(purchase.designId);
    const customer = await this.props.services.customersService.getCustomer(
      purchase.customerId,
    );

    const purchased = await repo.createPurchasedGiftCard({
      designId: purchase.designId,
      giftCardId: giftCard._id,
      amountPurchased: purchase.amountPurchased,
      customerId: purchase.customerId,
      toName: purchase.toName,
      toEmail: purchase.toEmail || undefined,
      message: purchase.message,
      cardGenerationStatus: "pending",
      invoiceGenerationStatus: "pending",
      recipientDeliveryStatus: "pending",
      customerDeliveryStatus: "pending",
      purchaseChannel: "admin",
    });

    logger.debug(
      { purchasedId: purchased._id, code, amount: purchase.amountPurchased },
      "Purchased gift card created",
    );

    if (!isPaymentLink) {
      await this.props.services.jobService.scheduleJob({
        type: "app",
        executeAt: "now",
        appId: appData._id,
        payload: {
          type: "generate-gift-card",
          purchasedGiftCardId: purchased._id,
          sendEmails: {
            recipient: purchase.sendRecipientEmail ?? false,
            customer: purchase.sendCustomerEmail ?? false,
          },
        } satisfies GiftCardStudioJobPayload,
      });

      await this.props.services.jobService.scheduleJob({
        type: "app",
        executeAt: "now",
        appId: appData._id,
        payload: {
          type: "generate-invoice",
          purchasedGiftCardId: purchased._id,
          sendEmails: {
            recipient: purchase.sendRecipientEmail ?? false,
            customer: purchase.sendCustomerEmail ?? false,
          },
        } satisfies GiftCardStudioJobPayload,
      });

      logger.debug(
        {
          purchasedId: purchased._id,
          code,
          amount: purchase.amountPurchased,
          sendEmails: {
            recipient: purchase.sendRecipientEmail ?? false,
            customer: purchase.sendCustomerEmail ?? false,
          },
        },
        "Successfully scheduled generate gift card job",
      );
    }

    await this.emitPurchaseCreated(
      appData,
      purchased,
      design?.name ?? "",
      {
        giftCardCode: code,
        customerName: customer?.name,
        customerEmail: customer?.email,
      },
      this.adminEventSource(memberId),
    );

    logger.info(
      {
        purchasedId: purchased._id,
        designId: purchase.designId,
        amount: purchase.amountPurchased,
        paymentLink: isPaymentLink,
      },
      "Purchased gift card created",
    );

    return repo.getPurchasedGiftCardById(purchased._id);
  }

  /**
   * @appApi
   * summary: Delete a purchased gift card
   * action: DeletePurchasedGiftCardActionType
   * route: purchases/{purchaseId}
   * httpMethod: delete
   * request: deletePurchasedGiftCardActionSchema
   * response: "boolean"
   */
  private async processDeletePurchasedGiftCard(
    appData: ConnectedAppData,
    data: DeletePurchasedGiftCardAction,
    repo: GiftCardStudioRepositoryService,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processDeletePurchasedGiftCard");
    const deleted = await repo.deletePurchasedGiftCard(data.id);
    if (!deleted) {
      logger.warn(
        { id: data.id },
        "Purchased gift card not found or not allowed to be deleted",
      );

      throw new ConnectedAppRequestError(
        "purchased_gift_card_not_found",
        { id: data.id },
        405,
        "Purchased gift card not found",
      );
    }

    logger.info(
      { id: data.id },
      "Purchased gift card deleted, cleaning up related assets",
    );

    if (
      await this.props.services.assetsStorage.checkExists(
        getFileName(appData._id, data.id, "gift-card", "png"),
      )
    ) {
      logger.debug(
        { fileName: getFileName(appData._id, data.id, "gift-card", "png") },
        "Deleting gift card PNG",
      );

      await this.props.services.assetsStorage.deleteFile(
        getFileName(appData._id, data.id, "gift-card", "png"),
      );
    }

    if (
      await this.props.services.assetsStorage.checkExists(
        getFileName(appData._id, data.id, "gift-card", "pdf"),
      )
    ) {
      logger.debug(
        { fileName: getFileName(appData._id, data.id, "gift-card", "pdf") },
        "Deleting gift card PDF",
      );

      await this.props.services.assetsStorage.deleteFile(
        getFileName(appData._id, data.id, "gift-card", "pdf"),
      );
    }

    if (
      await this.props.services.assetsStorage.checkExists(
        getFileName(appData._id, data.id, "invoice", "pdf"),
      )
    ) {
      logger.debug(
        { fileName: getFileName(appData._id, data.id, "invoice", "pdf") },
        "Deleting invoice PDF",
      );

      await this.props.services.assetsStorage.deleteFile(
        getFileName(appData._id, data.id, "invoice", "pdf"),
      );
    }

    logger.info({ id: data.id }, "Related assets cleaned up");
    await this.emitGiftCardStudioEvent(
      GIFT_CARD_STUDIO_PURCHASE_DELETED_EVENT_TYPE,
      {
        appId: appData._id,
        purchaseId: data.id,
      },
      this.adminEventSource(memberId),
    );

    return deleted;
  }

  /**
   * @appApi
   * summary: Regenerate gift card assets
   * action: RegenerateGiftCardAssetsActionType
   * route: purchases/{purchaseId}/asset-generation-jobs
   * httpMethod: post
   * request: regenerateGiftCardAssetsActionSchema
   * response: "null"
   */
  private async processRegenerateGiftCardAssets(
    appData: ConnectedAppData,
    data: RegenerateGiftCardAssetsAction,
  ) {
    const logger = this.loggerFactory("processRegenerateGiftCardAssets");
    logger.debug(
      {
        appId: appData._id,
        purchasedGiftCardId: data.id,
        assetType: data.assetType,
      },
      "Scheduling regeneration of gift card assets",
    );

    const payload: GiftCardStudioJobPayload =
      data.assetType === "gift-card"
        ? {
            type: "generate-gift-card",
            purchasedGiftCardId: data.id,
          }
        : {
            type: "generate-invoice",
            purchasedGiftCardId: data.id,
          };

    const repo = this.getRepositoryService(appData._id, appData.organizationId);
    const purchased = await repo.getPurchasedGiftCardById(data.id);
    if (!purchased) {
      logger.warn({ purchasedId: data.id }, "Purchased gift card not found");
      throw new ConnectedAppRequestError(
        "purchased_gift_card_not_found",
        { purchasedId: data.id },
        404,
        "Purchased gift card not found",
      );
    }

    if (data.assetType === "gift-card") {
      await repo.updatePurchasedGiftCardStatus(data.id, {
        cardGenerationStatus: "pending",
      });
    } else {
      await repo.updatePurchasedGiftCardStatus(data.id, {
        invoiceGenerationStatus: "pending",
      });
    }

    await this.props.services.jobService.scheduleJob({
      type: "app",
      executeAt: "now",
      appId: appData._id,
      payload,
    });

    logger.info(
      {
        appId: appData._id,
        purchasedGiftCardId: data.id,
        assetType: data.assetType,
      },
      "Scheduled regeneration of gift card assets",
    );
  }

  /**
   * @appApi
   * summary: Resend a purchase email
   * action: ResendEmailActionType
   * route: purchases/{purchaseId}/emails
   * httpMethod: post
   * request: resendEmailActionSchema
   * response: "boolean"
   */
  private async processResendEmail(
    appData: ConnectedAppData,
    { id, participantType }: ResendEmailAction,
    repo: GiftCardStudioRepositoryService,
  ) {
    const logger = this.loggerFactory("processResendEmail");

    logger.debug({ id, participantType }, `Resend email to ${participantType}`);

    const purchased = await repo.getPurchasedGiftCardById(id);
    if (!purchased) {
      logger.warn({ id }, "Purchased gift card not found");
      throw new ConnectedAppRequestError(
        "purchased_gift_card_not_found",
        { id },
        404,
        "Purchased gift card not found",
      );
    }

    const jobProcessor = new GiftCardStudioJobProcessor(
      appData.organizationId,
      this.props.services,
      repo,
    );

    if (participantType === "customer") {
      if (purchased.invoiceGenerationStatus !== "completed") {
        logger.warn({ id, participantType }, "Invoice not generated yet");
        throw new ConnectedAppRequestError(
          "invoice_not_generated",
          { id, participantType },
          400,
          "Invoice not generated yet",
        );
      }

      if (purchased.cardGenerationStatus !== "completed") {
        logger.warn({ id, participantType }, "Gift card not generated yet");
        throw new ConnectedAppRequestError(
          "gift_card_not_generated",
          { id, participantType },
          400,
          "Gift card not generated yet",
        );
      }

      await repo.updatePurchasedGiftCardStatus(id, {
        customerDeliveryStatus: "scheduled",
      });

      await jobProcessor.sendEmailToCustomer(appData, purchased);
    } else {
      if (purchased.cardGenerationStatus !== "completed") {
        logger.warn({ id, participantType }, "Gift card not generated yet");
        throw new ConnectedAppRequestError(
          "gift_card_not_generated",
          { id, participantType },
          400,
          "Gift card not generated yet",
        );
      }

      await repo.updatePurchasedGiftCardStatus(id, {
        recipientDeliveryStatus: "scheduled",
      });

      await jobProcessor.sendEmailToRecipient(appData, purchased);
    }

    logger.info({ id, participantType }, "Successfully resend email");
    return true;
  }

  private async generateUniqueGiftCardCode(): Promise<string> {
    const logger = this.loggerFactory("generateUniqueGiftCardCode");
    for (let i = 0; i < 50; i++) {
      const code = generateGiftCardCode();
      const unique =
        await this.props.services.giftCardsService.checkGiftCardCodeUnique(
          code,
        );

      if (unique) return code;
    }

    logger.error("Could not generate unique gift card code after 50 attempts");
    throw new Error("Could not generate unique gift card code");
  }

  /**
   * @appApi
   * summary: Preview a gift card
   * action: GetPreviewActionType
   * route: previews
   * httpMethod: post
   * request: getPreviewActionSchema
   * response: "GiftCardStudioPreviewResponse"
   */
  private async processGetPreview(
    appData: ConnectedAppData,
    data: {
      designId: string;
      amount: number;
      name?: string;
      email?: string;
      phone?: string;
      toName?: string;
      toEmail?: string;
      message?: string;
    },
    repo: GiftCardStudioRepositoryService,
  ): Promise<{ success: true; imageDataUrl: string }> {
    const design = await repo.getDesignById(data.designId);
    if (!design) {
      throw new ConnectedAppRequestError(
        "design_not_found",
        { id: data.designId },
        404,
        "Design not found",
      );
    }

    const { timeZone } =
      await this.props.services.configurationService.getConfiguration(
        "general",
      );

    const settings = (appData.data as GiftCardStudioSettings) ?? {};
    const expirationMonths = settings.expirationMonths;
    const locale = await getLocale();
    const expiresAt = expirationMonths
      ? DateTime.now()
          .plus({ months: expirationMonths })
          .setZone(timeZone)
          .setLocale(locale)
      : null;

    const payload = {
      designId: data.designId,
      amount: data.amount,
      name: String(data.name ?? ""),
      email: String(data.email ?? ""),
      phone: String(data.phone ?? ""),
      toName: String(data.toName ?? ""),
      toEmail: String(data.toEmail ?? ""),
      message: String(data.message ?? ""),
      code: "PREVIEW",
      expiresAt,
    };

    const imageDataUrl = await this.generatePreviewImage(design, payload);
    return { success: true as const, imageDataUrl };
  }

  /**
   * @appApi
   * summary: Update settings
   * action: UpdateSettingsActionType
   * route: settings
   * httpMethod: put
   * request: updateSettingsActionSchema
   * response: "GiftCardStudioSettingsResponse"
   */
  private async processUpdateSettings(
    appData: ConnectedAppData,
    data: Record<string, unknown>,
  ) {
    const logger = this.loggerFactory("processUpdateSettings");
    const current = (appData.data as GiftCardStudioSettings) ?? {};
    const { type: _t, ...rest } = data;
    const next = { ...current, ...rest };
    await this.props.update({ data: next });
    logger.info({ keys: Object.keys(rest) }, "Settings updated");
    return next;
  }

  private async handlePurchaseRequest(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const logger = this.loggerFactory("handlePurchaseRequest");

    const body = await request.json();
    const { success, error, data } = purchaseRequestSchema.safeParse(body);
    if (!success) {
      logger.debug({ error }, "Purchase rejected: invalid body");
      return Response.json(
        { success: false, code: "invalid_body", error },
        { status: 400 },
      );
    }

    const { amount, designId, name, email, phone, intentId, message, ...rest } =
      data;

    const settings = (appData.data as GiftCardStudioSettings) ?? {};
    if (amount < settings.minAmount || amount > settings.maxAmount) {
      logger.debug(
        {
          amount,
          minAmount: settings.minAmount,
          maxAmount: settings.maxAmount,
        },
        "Purchase rejected: amount is out of range",
      );

      return Response.json(
        { success: false, code: "amount_out_of_range" },
        { status: 400 },
      );
    }

    const intent =
      await this.props.services.paymentsService.getIntent(intentId);

    if (!intent) {
      logger.debug({ intentId }, "Purchase rejected: intent not found");
      return Response.json(
        { success: false, code: "intent_not_found" },
        { status: 404 },
      );
    }

    if (intent.amount !== amount) {
      logger.debug(
        { intentId, amount },
        "Purchase rejected: intent amount does not match",
      );

      return Response.json(
        { success: false, code: "intent_amount_does_not_match" },
        { status: 400 },
      );
    }

    const customer =
      await this.props.services.customersService.getOrUpsertCustomer(
        {
          email,
          phone,
          name,
        },
        await this.props.services.connectedAppsService.attachPublicEventContext(
          { actor: "customer" },
          request,
        ),
      );

    if (intent.customerId !== customer._id) {
      logger.debug(
        { intentId, customerId: customer._id },
        "Purchase rejected: intent customer id does not match",
      );

      return Response.json(
        { success: false, code: "intent_customer_id_does_not_match" },
        { status: 400 },
      );
    }

    logger.debug(
      { intentId, customerId: customer._id },
      "Intent found, creating payment",
    );

    const purchaseSource =
      await this.props.services.connectedAppsService.attachPublicEventContext(
        {
          actor: "customer" as const,
          actorId: customer._id,
        },
        request,
      );

    const payment = await this.props.services.paymentsService.createPayment(
      {
        amount,
        customerId: customer._id,
        description: "giftCard",
        type: "payment",
        method: "online",
        status: "paid",
        paidAt: new Date(),
        intentId,
        appId: intent.appId,
        appName: intent.appName,
        externalId: intent.externalId,
        data: intent.data,
      },
      purchaseSource,
    );

    logger.debug(
      { paymentId: payment._id },
      "Payment created, creating gift card",
    );

    const code = await this.generateUniqueGiftCardCode();

    const giftCard = await this.props.services.giftCardsService.createGiftCard(
      {
        code,
        amount,
        customerId: customer._id,
        paymentId: payment._id,
        expiresAt: settings.expirationMonths
          ? DateTime.now()
              .plus({ months: settings.expirationMonths })
              .endOf("day")
              .toJSDate()
          : undefined,
        source: {
          appName: appData.name,
          appId: appData._id,
        },
      },
      purchaseSource,
    );

    logger.debug(
      { giftCardId: giftCard._id, code, amount },
      "Gift card created, creating purchased gift card",
    );

    const repo = this.getRepositoryService(appData._id, appData.organizationId);
    const design = await repo.getDesignById(designId);

    const purchased = await repo.createPurchasedGiftCard({
      designId,
      giftCardId: giftCard._id,
      amountPurchased: amount,
      customerId: customer._id,
      toName: rest.sendToSomeoneElse ? rest.toName : customer.name,
      toEmail: rest.sendToSomeoneElse ? rest.toEmail : customer.email,
      message: message,
      cardGenerationStatus: "pending",
      invoiceGenerationStatus: "pending",
      recipientDeliveryStatus: "pending",
      customerDeliveryStatus: "pending",
      purchaseChannel: "customer",
    });

    logger.debug(
      { purchasedId: purchased._id, code, amount },
      "Purchased gift card created, scheduling gift card and invoice generation jobs",
    );

    await this.props.services.jobService.scheduleJob({
      type: "app",
      executeAt: "now",
      appId: appData._id,
      payload: {
        type: "generate-gift-card",
        purchasedGiftCardId: purchased._id,
        sendEmails: {
          recipient: rest.sendToSomeoneElse ?? false,
          customer: true,
        },
      } satisfies GiftCardStudioJobPayload,
    });

    await this.props.services.jobService.scheduleJob({
      type: "app",
      executeAt: "now",
      appId: appData._id,
      payload: {
        type: "generate-invoice",
        purchasedGiftCardId: purchased._id,
        sendEmails: {
          recipient: rest.sendToSomeoneElse ?? false,
          customer: true,
        },
      } satisfies GiftCardStudioJobPayload,
    });

    await this.emitPurchaseCreated(
      appData,
      purchased,
      design?.name ?? "",
      {
        giftCardCode: code,
        customerName: customer.name,
        customerEmail: customer.email,
      },
      purchaseSource,
    );

    logger.debug(
      {
        purchasedId: purchased._id,
        code,
        amount,
        sendEmails: {
          recipient: rest.sendToSomeoneElse ?? false,
          customer: true,
        },
      },
      "Successfully scheduled generate gift card job",
    );

    logger.info(
      {
        purchasedId: purchased._id,
        designId,
        amount,
      },
      "Purchased gift card created",
    );

    return Response.json({ success: true, giftCardCode: code });
  }

  private async handleIntentRequest(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const logger = this.loggerFactory("handleIntentRequest");

    const body = await request.json();
    const { success, error, data } = intentRequestSchema.safeParse(body);
    if (!success) {
      logger.debug({ error }, "Intent rejected: invalid body");
      return Response.json(
        { success: false, code: "invalid_body", error },
        { status: 400 },
      );
    }

    const { amount, intentId, email, phone, name } = data;
    const settings = (appData.data as GiftCardStudioSettings) ?? {};

    const organization =
      await this.props.services.organizationService.getOrganization();

    const planTier = resolvePlanTierFromOrganization(organization);
    if (!canUseFeature(planTier, "payments")) {
      logger.debug(
        { planTier },
        "Intent rejected: payments feature unavailable",
      );

      return Response.json(
        { success: false, code: "subscription_upgrade_required" },
        { status: 402 },
      );
    }

    if (amount < settings.minAmount || amount > settings.maxAmount) {
      logger.debug(
        {
          amount,
          minAmount: settings.minAmount,
          maxAmount: settings.maxAmount,
        },
        "Intent rejected: amount is out of range",
      );

      return Response.json(
        { success: false, code: "amount_out_of_range" },
        { status: 400 },
      );
    }

    const defaultApps =
      await this.props.services.configurationService.getConfiguration(
        "defaultApps",
      );

    const paymentAppId = defaultApps?.paymentAppId;

    if (!paymentAppId) {
      logger.debug({}, "Default payment app is not configured");
      return Response.json(
        { success: false, code: "payment_app_required" },
        { status: 405 },
      );
    }

    const { app, service } =
      await this.props.services.connectedAppsService.getAppService<IPaymentProcessor>(
        paymentAppId,
      );

    const formProps = service.getFormProps(app);
    const customer =
      await this.props.services.customersService.getOrUpsertCustomer(
        {
          email,
          phone,
          name,
        },
        await this.props.services.connectedAppsService.attachPublicEventContext(
          { actor: "customer" },
          request,
        ),
      );

    const intentUpdate = {
      amount,
      appId: app._id,
      appName: app.name,
      request: {
        amount,
      },
      customerId: customer._id,
      type: "purchase",
    } satisfies Omit<PaymentIntentUpdateModel, "status">;

    logger.debug(
      { intent: intentUpdate, isUpdating: !!intentId },
      "Creating or updating intent",
    );

    const intentResult = intentId
      ? await this.props.services.paymentsService.updateIntent(intentId, {
          ...intentUpdate,
          status: "created",
        })
      : await this.props.services.paymentsService.createIntent(intentUpdate);

    const { request: _, ...intent } = intentResult;

    logger.debug(
      { intent, isUpdating: !!intentId },
      "Successfully created or updated intent",
    );

    return Response.json({
      formProps,
      intent,
      amount,
      amountPaid: 0,
      amountTotal: amount,
      isFixedAmount: true,
    } satisfies CollectPayment);
  }

  private async handlePreviewRequest(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const logger = this.loggerFactory("handlePreviewRequest");
    try {
      const body = await request.json();
      const { success, error, data } =
        fetchPreviewPayloadSchema.safeParse(body);

      if (!success) {
        logger.debug({ error }, "Preview rejected: invalid body");
        return Response.json(
          { success: false, code: "invalid_body", error },
          { status: 400 },
        );
      }

      const { designId, amount, fromName, toName, message } = data;
      const settings = (appData.data as GiftCardStudioSettings) ?? {};
      if (settings.minAmount && amount < settings.minAmount) {
        logger.debug(
          { amount, minAmount: settings.minAmount },
          "Preview rejected: amount is less than minimum amount",
        );

        return Response.json(
          {
            success: false,
            code: "amount_less_than_minimum",
            error: "Amount is less than minimum amount",
          },
          { status: 400 },
        );
      }

      if (settings.maxAmount && amount > settings.maxAmount) {
        logger.debug(
          { amount, maxAmount: settings.maxAmount },
          "Preview rejected: amount is greater than maximum amount",
        );

        return Response.json(
          {
            success: false,
            code: "amount_greater_than_maximum",
            error: "Amount is greater than maximum amount",
          },
          { status: 400 },
        );
      }

      const repo = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const design = await repo.getDesignById(designId as string);
      if (!design) {
        logger.debug({ designId }, "Preview rejected: design not found");
        return Response.json(
          {
            success: false,
            code: "design_not_found",
            error: "Design not found",
          },
          { status: 404 },
        );
      }

      const expirationMonths = settings.expirationMonths;
      const locale = await getLocale();
      const { timeZone } =
        await this.props.services.configurationService.getConfiguration(
          "general",
        );

      const expiresAt = expirationMonths
        ? DateTime.now()
            .plus({ months: expirationMonths })
            .setLocale(locale)
            .setZone(timeZone)
        : null;

      const payload = {
        designId,
        amount,
        name: fromName ?? "",
        toName: (toName || fromName) ?? "",
        message: message ?? "",
        code: "PREVIEW",
        expiresAt,
      };

      const imageDataUrl = await this.generatePreviewImage(design, payload);
      logger.info(
        { designId, dataUrlLength: imageDataUrl?.length },
        "Preview generated",
      );

      return Response.json({
        success: true,
        imageDataUrl,
      } satisfies FetchPreviewResponse);
    } catch (e) {
      logger.error({ error: e }, "Preview request failed");
      return Response.json(
        { success: false, code: "preview_failed", error: String(e) },
        { status: 500 },
      );
    }
  }

  private async generatePreviewImage(
    designDoc: DesignModel,
    payload: {
      designId: string;
      amount: number;
      name: string;
      toName: string;
      message: string;
      code: string;
      expiresAt: DateTime | null;
    },
  ): Promise<string> {
    const logger = this.loggerFactory("generatePreviewImage");
    logger.debug({ designId: payload.designId }, "Generating preview image");
    const design = designDoc.design;
    const { general, brand } =
      await this.props.services.configurationService.getConfigurations(
        "general",
        "brand",
      );

    const amountFormatted = formatAmountWithCurrency(
      payload.amount,
      brand.language,
      general.currency,
    );

    const fields: FieldKeyValues = {
      amount: amountFormatted,
      code: payload.code ?? "PREVIEW",
      to: payload.toName ?? "",
      from: payload.name ?? "",
      message: payload.message ?? "",
      expiresAt: payload.expiresAt,
    };

    try {
      logger.debug({ designId: payload.designId }, "Rendering gift card");
      const pngBuffer = await renderGiftCard({
        design,
        fields,
        format: "png",
      });

      const base64 = pngBuffer.toString("base64");
      logger.debug(
        { designId: payload.designId, sizeBytes: pngBuffer.length },
        "Preview rendered via renderGiftCard",
      );

      return `data:image/png;base64,${base64}`;
    } catch (e) {
      logger.warn(
        { error: e, designId: payload.designId },
        "Render failed, using fallback SVG preview",
      );

      return this.generatePreviewImageFallback({ ...payload, amountFormatted });
    }
  }

  public async listAITools(
    _appData: ConnectedAppData,
  ): Promise<AppAIToolDefinition[]> {
    return GIFT_CARD_STUDIO_AI_TOOL_DEFINITIONS;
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

    return executeGiftCardStudioAiTool(name, args, {
      appData,
      repositoryService,
    });
  }

  public async listAgents(
    _appData: ConnectedAppData,
  ): Promise<AIAgentDescriptor[]> {
    return [
      {
        id: "create-design",
        label: "Create or update gift card design",
        description: [
          "Design and save a gift card layout.",
          "Omit id to create. Pass id (from gift-card list/get tools) to redesign an existing card.",
          "For small field patches prefer propose_update_gift_card_design.",
          "Returns an edit link after save.",
        ].join(" "),
        auth: {
          requiredPermission: { resource: "giftCard", action: "update" },
        },
        inputSchema: {
          type: "object",
          properties: {
            brief: { type: "string" },
            id: {
              type: "string",
              description:
                "Existing gift card design id to update. Omit to create.",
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
    if (agentId !== "create-design") {
      return {
        status: "error",
        message: `Unknown gift-card agent: ${agentId}`,
      };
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

    const { getDefaultDesign } = await import("../designer/lib/store");

    try {
      const existing = existingId
        ? await repositoryService.getDesignById(existingId)
        : null;

      if (existingId && !existing) {
        return {
          status: "error",
          message: `Gift card design not found: ${existingId}`,
        };
      }

      const currentName = nameHint || existing?.name || "";
      const design = existing?.design ?? getDefaultDesign();

      const generate = await runGiftCardAiGenerate({
        appData,
        services: this.props.services,
        actionId: existing ? "custom_instruction" : "generate_design",
        instruction: brief,
        context: {
          design,
          currentName,
          needsDesignName: !currentName,
        },
        designId: existing?._id,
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

      if (!("proposal" in generate)) {
        return {
          status: "error",
          message: generate.summary,
        };
      }

      const proposal = generate.proposal;
      const name = proposal.name?.trim() || currentName || "Gift card design";

      const unique = await repositoryService.checkDesignNameUnique(
        name,
        existing?._id,
      );

      const finalName = unique
        ? name
        : `${name.slice(0, 48)}-${Date.now().toString(36)}`;

      const designPayload = {
        name: finalName,
        design: proposal.design ?? design,
        isArchived: existing?.isArchived ?? false,
      };

      if (input.prepareOnly === true) {
        return {
          status: "completed",
          title: finalName,
          summary: proposal.summary,
          data: {
            design: { ...designPayload, isArchived: true },
            imageQueries: proposal.imageQueries,
            canvasBackgroundImageQuery: proposal.canvasBackgroundImageQuery,
          },
        };
      }

      if (existing) {
        const updated = await repositoryService.updateDesign(
          existing._id,
          designPayload,
        );

        if (!updated) {
          return {
            status: "error",
            message: `Failed to update gift card design: ${existing._id}`,
          };
        }

        return {
          status: "completed",
          id: updated._id,
          title: updated.name,
          editHref: `/dashboard/gift-card-studio/edit?id=${updated._id}`,
          summary: proposal.summary,
        };
      }

      const created = await repositoryService.createDesign(designPayload);

      return {
        status: "completed",
        id: created._id,
        title: created.name,
        editHref: `/dashboard/gift-card-studio/edit?id=${created._id}`,
        summary: proposal.summary,
      };
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "Failed to save gift card design",
      };
    }
  }

  private generatePreviewImageFallback(payload: {
    amountFormatted: string;
    name: string;
    code: string;
  }): string {
    const name = String(payload.name ?? "");
    const code = String(payload.code ?? "PREVIEW");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="250" viewBox="0 0 400 250">
      <rect width="400" height="250" fill="#f8fafc"/>
      <text x="20" y="30" font-family="sans-serif" font-size="16" fill="#0f172a">Gift Card Preview</text>
      <text x="20" y="55" font-family="sans-serif" font-size="12" fill="#0f172a">Amount: ${escapeXml(payload.amountFormatted)}</text>
      <text x="20" y="75" font-family="sans-serif" font-size="12" fill="#0f172a">From: ${escapeXml(name || "-")}</text>
      <text x="20" y="95" font-family="sans-serif" font-size="12" fill="#0f172a">Code: ${escapeXml(code)}</text>
      <text x="20" y="130" font-family="sans-serif" font-size="14" font-weight="bold" fill="#dc2626">PREVIEW - NOT A REAL CARD</text>
    </svg>`;

    const base64 = Buffer.from(svg, "utf-8").toString("base64");
    return `data:image/svg+xml;base64,${base64}`;
  }
}

function personImage(name?: string | null, src?: string | null) {
  const label = name?.trim();
  if (!label && !src) return undefined;

  const fallback =
    label
      ?.split(" ")
      .map((part) => part[0]?.toUpperCase())
      .filter(Boolean)
      .slice(0, 2)
      .join("") || "?";

  return { src: src || undefined, fallback };
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
