import { getI18nAsync } from "@hacado/i18n/server";
import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import { resolvePlanTierFromOrganization } from "@hacado/services/billing";
import {
  renderResolvedEmailTemplate,
  resolveEmailTemplate,
} from "@hacado/services/resolve-email-template";
import type {
  IAvoInsightMaterialProvider,
  InsightMaterialPreparationResult,
  ITemplateResourceProvider,
} from "@hacado/types/apps";
import {
  ApiRequest,
  ApiResponse,
  ConnectedAppData,
  ConnectedAppRequestError,
  ConnectedAppStatusWithText,
  CreatePaymentLinkRequest,
  DemoArguments,
  ICommunicationTemplatesProvider,
  IConnectedApp,
  IConnectedAppProps,
  IDemoArgumentsProvider,
  IEventSubscriber,
  IPaymentLinkProvider,
  IPaymentProcessor,
  IPublicPageProvider,
  PaymentLinkResult,
  PublicPageChrome,
  PublicPageChromeContext,
  PublicPageClaim,
  SendPaymentLinkRequest,
} from "@hacado/types/apps";
import type { InsightCandidate } from "@hacado/types/avo-insights";
import {
  CollectPayment,
  Payment,
  PaymentIntentUpdateModel,
  PaymentLinkPayment,
} from "@hacado/types/booking";
import {
  CUSTOMER_SESSION_COOKIE,
  readCookieValue,
} from "@hacado/types/customer-auth";
import {
  customerEventSource,
  EventEnvelope,
  EventSource,
  PAYMENT_INTENT_PAID_EVENT_TYPE,
  PAYMENT_UPDATED_EVENT_TYPE,
  PaymentIntentPaidPayload,
  PaymentUpdatedPayload,
  systemEventSource,
} from "@hacado/types/events";
import { resolvePageHeaderPosition } from "@hacado/types/pages";
import { TemplateTemplatesList } from "@hacado/types/templates";
import { formatAmountWithCurrency } from "@hacado/utils/currency";
import { demoAppointment } from "@hacado/utils/fixtures";
import {
  appendSharedPoolSuffix,
  isPlatformSmsCountry,
  isSmsEnabled,
  smsCustomerName,
} from "@hacado/utils/sms";
import { template, templateSafeWithError } from "@hacado/utils/string";
import { canUseFeature } from "@hacado/utils/subscription";
import { getTemplateArguments } from "@hacado/utils/template-arguments";
import { getAdminUrl, getWebsiteUrl } from "@hacado/utils/website";
import { randomBytes } from "crypto";
import { DateTime } from "luxon";
import { PAYMENT_LINK_VERIFIED_COOKIE } from "./const";
import { demoPaymentLink } from "./demo-arguments";
import {
  paymentLinkDraft,
  paymentLinkInsightMaterials,
  resolvePaymentLinkInsightDestination,
  savePaymentLinkInsight,
  supportsPaymentLinkInsight,
} from "./insights";
import { getPaymentLinkSms } from "./messages";
import { PaymentLinksSettings, paymentLinksSettingsSchema } from "./models";
import {
  PAYMENT_LINKS_PAYMENT_PAID_EVENT_TYPE,
  type PaymentLinksPaymentPaidPayload,
} from "./models/events";
import { paymentLinkTemplateResourceProvider } from "./template-resources";
import { getPaymentLinksEmail, PaymentLinksTemplates } from "./templates";
import {
  PaymentLinksAdminAllKeys,
  PaymentLinksAdminKeys,
  PaymentLinksAdminNamespace,
  PaymentLinksPublicKeys,
  paymentLinksPublicNamespace,
} from "./translations/types";

const PAYMENTS_COLLECTION = "payments";

function normalizeEmail(value?: string | null): string | undefined {
  const trimmed = value?.trim().toLowerCase();
  return trimmed || undefined;
}

function normalizePhone(value?: string | null): string | undefined {
  const digits = value?.replaceAll(/[^+0-9]/gi, "");
  return digits || undefined;
}

function verifiedCookieHeader(publicId: string): string {
  return `${PAYMENT_LINK_VERIFIED_COOKIE}=${encodeURIComponent(publicId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=3600`;
}

export class PaymentLinksConnectedApp
  implements
    IConnectedApp,
    IPaymentLinkProvider,
    IAvoInsightMaterialProvider,
    ITemplateResourceProvider,
    IPublicPageProvider,
    ICommunicationTemplatesProvider,
    IDemoArgumentsProvider,
    IEventSubscriber
{
  protected readonly loggerFactory: LoggerFactory;

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "PaymentLinksConnectedApp",
      props.organizationId,
    );
  }

  public getInsightMaterialAssets: IAvoInsightMaterialProvider["getInsightMaterialAssets"] =
    (app) => {
      const logger = this.loggerFactory("getInsightMaterialAssets");
      const materials = paymentLinkInsightMaterials(app);
      logger.debug(
        { appId: app._id, count: materials.length },
        "Payment link insight materials loaded",
      );

      return materials;
    };

  public getTemplateResourceDefinitions: ITemplateResourceProvider["getTemplateResourceDefinitions"] =
    (app, target) =>
      paymentLinkTemplateResourceProvider(
        this.props.services,
      ).getTemplateResourceDefinitions(app, target);
  public listTemplateResourceOptions: ITemplateResourceProvider["listTemplateResourceOptions"] =
    (app, asset, target, query) =>
      paymentLinkTemplateResourceProvider(
        this.props.services,
      ).listTemplateResourceOptions(app, asset, target, query);
  public resolveTemplateResource: ITemplateResourceProvider["resolveTemplateResource"] =
    (app, asset, id, target) =>
      paymentLinkTemplateResourceProvider(
        this.props.services,
      ).resolveTemplateResource(app, asset, id, target);

  public getInsightMaterialAssetsForInsight(
    app: ConnectedAppData,
    insight: InsightCandidate,
  ) {
    const logger = this.loggerFactory("getInsightMaterialAssetsForInsight");
    const supported = supportsPaymentLinkInsight(insight);
    logger.debug(
      { appId: app._id, detectorId: insight.detectorId, supported },
      "Payment link insight eligibility checked",
    );

    return supported ? paymentLinkInsightMaterials(app) : [];
  }

  public prepareInsightMaterial: IAvoInsightMaterialProvider["prepareInsightMaterial"] =
    async (app, input): Promise<InsightMaterialPreparationResult> => {
      const logger = this.loggerFactory("prepareInsightMaterial");
      logger.debug(
        { event: "function.enter", appId: app._id, asset: input.asset },
        "Preparing payment link insight material",
      );

      if (input.asset !== `app:${app._id}:payment-link` || !input.insight) {
        logger.warn(
          {
            appId: app._id,
            asset: input.asset,
            reason: "unsupported_material_or_insight",
          },
          "Payment link insight material rejected",
        );

        throw new Error("Unsupported material");
      }

      try {
        logger.debug(
          { appId: app._id, asset: input.asset, stage: "build_draft" },
          "Building payment link insight draft",
        );

        const data = await paymentLinkDraft(this.props.services, input.insight);
        logger.debug(
          { event: "function.return", appId: app._id, asset: input.asset },
          "Payment link insight material prepared",
        );

        return {
          status: "completed",
          presentation: { kind: "app", appName: app.name },
          data,
        };
      } catch (err) {
        logger.error(
          { event: "function.error", err, appId: app._id, asset: input.asset },
          "Payment link insight material preparation failed",
        );

        throw err;
      }
    };

  public saveInsightMaterial: IAvoInsightMaterialProvider["saveInsightMaterial"] =
    async (app, asset, data, context) => {
      const logger = this.loggerFactory("saveInsightMaterial");
      logger.debug(
        {
          event: "function.enter",
          appId: app._id,
          asset,
          preparationId: context?.preparationId,
        },
        "Saving payment link insight material",
      );

      if (asset !== `app:${app._id}:payment-link`) {
        logger.warn(
          { appId: app._id, asset, reason: "unsupported_material" },
          "Payment link insight material rejected",
        );

        throw new Error("Unsupported material");
      }

      try {
        logger.debug(
          {
            appId: app._id,
            asset,
            preparationId: context?.preparationId,
            stage: "save_payment_link",
          },
          "Saving payment link from insight draft",
        );

        const result = await savePaymentLinkInsight(
          this.props.services,
          this,
          app,
          data,
          context,
        );

        logger.debug(
          {
            event: "function.return",
            appId: app._id,
            asset,
            preparationId: context?.preparationId,
          },
          "Payment link insight material saved",
        );

        return result;
      } catch (err) {
        logger.error(
          {
            event: "function.error",
            err,
            appId: app._id,
            asset,
            preparationId: context?.preparationId,
          },
          "Payment link insight material save failed",
        );

        throw err;
      }
    };

  public resolveInsightMaterialBinding: NonNullable<
    IAvoInsightMaterialProvider["resolveInsightMaterialBinding"]
  > = async (app, asset, savedId, insight) => {
    const logger = this.loggerFactory("resolveInsightMaterialBinding");
    logger.debug(
      { event: "function.enter", appId: app._id, asset, savedId },
      "Resolving payment link insight binding",
    );

    try {
      logger.debug(
        { appId: app._id, asset, savedId, stage: "resolve_destination" },
        "Checking saved payment link for insight binding",
      );

      const destination = await resolvePaymentLinkInsightDestination(
        this.props.services,
        app,
        asset,
        savedId,
        insight,
      );

      logger.debug(
        {
          event: "function.return",
          appId: app._id,
          asset,
          savedId,
          resolved: !!destination,
          ...(!destination ? { reason: "destination_unavailable" } : {}),
        },
        "Payment link insight binding checked",
      );

      return destination
        ? {
            arguments: {
              ...destination.templateArguments,
              paymentLink: destination.url,
            },
          }
        : null;
    } catch (err) {
      logger.error(
        { event: "function.error", err, appId: app._id, asset, savedId },
        "Payment link insight binding resolution failed",
      );

      throw err;
    }
  };

  public async getDemoArguments(): Promise<DemoArguments> {
    const organization =
      await this.props.services.organizationService.getOrganization();

    const websiteUrl = organization
      ? getWebsiteUrl(organization)
      : "https://example.com";

    const { brand, general } =
      await this.props.services.configurationService.getConfigurations(
        "brand",
        "general",
      );

    const amountFormatted = formatAmountWithCurrency(
      demoPaymentLink.amount,
      brand.language,
      general.currency,
    );

    return {
      payment: {
        ...demoPaymentLink,
        amountFormatted,
      },
      paymentLink: `${websiteUrl}/payment?id=${demoPaymentLink.publicId}`,
      customerName: smsCustomerName(demoAppointment.customer?.name),
    };
  }

  public async getCommunicationTemplates(
    _appData: ConnectedAppData,
  ): Promise<TemplateTemplatesList> {
    return PaymentLinksTemplates;
  }

  public async getPublicPageClaims(
    _appData: ConnectedAppData,
  ): Promise<PublicPageClaim[]> {
    return [{ slug: "payment", noIndex: true }];
  }

  public async getPublicPageChrome(
    appData: ConnectedAppData,
    _ctx: PublicPageChromeContext,
  ): Promise<PublicPageChrome | undefined> {
    const settings = (appData.data ?? {}) as PaymentLinksSettings;

    return {
      headerId: settings.headerId,
      footerId: settings.footerId,
      title: "Payment",
    };
  }

  /**
   * @appApi
   * summary: Update configuration
   * route: configuration
   * method: put
   * request: paymentLinksSettingsSchema
   * response: ConnectedAppStatusWithText
   */
  private async configure(
    appData: ConnectedAppData,
    request: PaymentLinksSettings,
  ): Promise<
    ConnectedAppStatusWithText<
      PaymentLinksAdminNamespace,
      PaymentLinksAdminKeys
    >
  > {
    const logger = this.loggerFactory("admin");
    logger.debug({ appId: appData._id }, "Processing Payment Links setup");

    const { data, success, error } =
      paymentLinksSettingsSchema.safeParse(request);

    if (!success) {
      logger.error({ error }, "Invalid Payment Links settings");
      throw new ConnectedAppRequestError(
        "invalid_request",
        { request, error },
        400,
        error.message,
      );
    }

    try {
      const status: ConnectedAppStatusWithText<
        PaymentLinksAdminNamespace,
        PaymentLinksAdminKeys
      > = {
        status: "connected",
        statusText:
          "app_payment-links_admin.statusText.successfully_set_up" satisfies PaymentLinksAdminAllKeys,
      };

      await this.props.update({
        data,
        ...status,
      });

      logger.info({ appId: appData._id }, "Payment Links configured");
      return status;
    } catch (err) {
      logger.error(
        { appId: appData._id, error: err },
        "Error processing Payment Links configuration",
      );

      await this.props.update({
        status: "failed",
        statusText:
          "app_payment-links_admin.statusText.error_processing_configuration" satisfies PaymentLinksAdminAllKeys,
      });

      throw err;
    }
  }

  public getRequiredPermissionForAdminCall() {
    return { resource: "app", action: "useCompany" } as const;
  }

  public async processAdminCall(
    appData: ConnectedAppData,
    slug: string[],
    request: Request,
  ) {
    if (
      slug.length !== 1 ||
      slug[0] !== "configuration" ||
      request.method !== "PUT"
    ) {
      return undefined;
    }

    return Response.json(await this.configure(appData, await request.json()));
  }

  public async install(appData: ConnectedAppData): Promise<void> {
    const logger = this.loggerFactory("install");
    logger.debug({ appId: appData._id }, "Installing Payment Links");

    try {
      const { pagesService } = this.props.services;

      const headers = await pagesService.getPageHeaders({ limit: 50 });
      const preferredHeader =
        headers.items.find(
          (item) => resolvePageHeaderPosition(item) !== "fixed",
        ) ?? headers.items[0];

      const footers = await pagesService.getPageFooters({ limit: 1 });
      const headerId = preferredHeader?._id;
      const footerId = footers.items[0]?._id;

      logger.debug(
        { appId: appData._id, headerId, footerId },
        "Using preferred page header and footer",
      );

      const currentSettings = (appData.data as PaymentLinksSettings) ?? {};
      const nextSettings: PaymentLinksSettings = {
        verification: currentSettings.verification ?? "none",
        emailTemplateId: currentSettings.emailTemplateId,
        smsTemplateId: currentSettings.smsTemplateId,
        headerId: currentSettings.headerId ?? headerId,
        footerId: currentSettings.footerId ?? footerId,
        linkExpiryDays: currentSettings.linkExpiryDays,
        tipsEnabled: currentSettings.tipsEnabled ?? false,
        tipPresets: currentSettings.tipPresets ?? [],
        notifyOnPaid: currentSettings.notifyOnPaid ?? false,
        notifyCoordinatorsOnPaid:
          currentSettings.notifyCoordinatorsOnPaid ?? false,
      };

      await this.props.update({
        data: nextSettings,
        status: "connected",
        statusText:
          "app_payment-links_admin.statusText.successfully_set_up" satisfies PaymentLinksAdminAllKeys,
      });

      logger.info(
        {
          appId: appData._id,
          headerId: nextSettings.headerId,
          footerId: nextSettings.footerId,
        },
        "Payment Links chrome seeded",
      );
    } catch (error) {
      logger.error(
        { appId: appData._id, error },
        "Failed to seed Payment Links on install",
      );

      throw error;
    }

    logger.info({ appId: appData._id }, "Payment Links installed");
  }

  public async createPaymentLink(
    appData: ConnectedAppData,
    request: CreatePaymentLinkRequest,
  ): Promise<PaymentLinkResult> {
    const logger = this.loggerFactory("createPaymentLink");
    logger.debug(
      { appId: appData._id, paymentId: request.paymentId },
      "Creating payment link",
    );

    const payment = await this.props.services.paymentsService.getPayment(
      request.paymentId,
    );

    if (!payment || payment.method !== "payment-link") {
      logger.error(
        { paymentId: request.paymentId },
        "Payment not found for payment link",
      );

      throw new ConnectedAppRequestError(
        "payment_not_found",
        { paymentId: request.paymentId },
        404,
      );
    }

    const settings = (appData.data ?? {}) as PaymentLinksSettings;
    const publicId = payment.publicId || randomBytes(16).toString("hex");

    let expiresAt = request.expiresAt ?? payment.expiresAt;
    if (!expiresAt && settings.linkExpiryDays) {
      logger.debug(
        { paymentId: payment._id, settings },
        "Setting payment link expiry date",
      );

      expiresAt = DateTime.now()
        .plus({ days: settings.linkExpiryDays })
        .toJSDate();
    }

    if (publicId !== payment.publicId || expiresAt !== payment.expiresAt) {
      logger.debug(
        { paymentId: payment._id, publicId, expiresAt },
        "Updating payment link",
      );

      await this.props.services.paymentsService.updatePayment(
        payment._id,
        {
          publicId,
          expiresAt,
        } as Partial<PaymentLinkPayment>,
        systemEventSource,
      );
    }

    const organization =
      await this.props.services.organizationService.getOrganization();

    if (!organization) {
      logger.error({ appId: appData._id }, "Organization not found");

      throw new ConnectedAppRequestError(
        "organization_not_found",
        { appId: appData._id },
        500,
      );
    }

    const websiteUrl = getWebsiteUrl(organization);
    const result: PaymentLinkResult = {
      id: payment._id,
      url: `${websiteUrl}/payment?id=${publicId}`,
      hostedOn: "hacado",
      expiresAt,
    };

    logger.info(
      { appId: appData._id, paymentId: payment._id, publicId },
      "Payment link created",
    );

    return result;
  }

  public async sendPaymentLink(
    appData: ConnectedAppData,
    payment: Payment,
    request: SendPaymentLinkRequest,
  ): Promise<void> {
    const logger = this.loggerFactory("sendPaymentLink");
    logger.debug({ paymentId: payment._id, request }, "Sending payment link");

    if (payment.method !== "payment-link") {
      logger.error({ paymentId: payment._id }, "Invalid payment method");

      throw new ConnectedAppRequestError(
        "invalid_payment_method",
        { paymentId: payment._id },
        400,
      );
    }

    const settings = (appData.data ?? {}) as PaymentLinksSettings;
    const customer = await this.props.services.customersService.getCustomer(
      payment.customerId,
    );

    if (!customer) {
      throw new ConnectedAppRequestError(
        "customer_not_found",
        { customerId: payment.customerId },
        404,
      );
    }

    logger.debug(
      { paymentId: payment._id, customerId: payment.customerId },
      "Customer found",
    );

    const organization =
      await this.props.services.organizationService.getOrganization();

    if (!organization) {
      logger.error({ appId: appData._id }, "Organization not found");

      throw new ConnectedAppRequestError(
        "organization_not_found",
        { appId: appData._id },
        500,
      );
    }

    const websiteUrl = getWebsiteUrl(organization);
    const paymentLink = `${websiteUrl}/payment?id=${payment.publicId}`;

    const { brand, general, booking, social, styling } =
      await this.props.services.configurationService.getConfigurations(
        "brand",
        "general",
        "booking",
        "social",
        "styling",
      );

    logger.debug(
      { paymentId: payment._id, appId: appData._id },
      "Configuration found",
    );

    const amountFormatted = formatAmountWithCurrency(
      payment.amount,
      brand.language,
      general.currency,
    );

    const tPublic = await getI18nAsync(paymentLinksPublicNamespace);
    const descriptionKey = payment.description as PaymentLinksPublicKeys;
    const description =
      payment.description && tPublic.has(descriptionKey)
        ? tPublic(descriptionKey)
        : payment.description;

    const args = await getTemplateArguments(this.props.services, {
      appointment: null,
      customer,
      config: { brand, general, booking, social, styling },
      adminUrl: getAdminUrl(),
      websiteUrl,
      additionalProperties: {
        payment: {
          ...payment,
          amountFormatted,
          description,
        },
        paymentLink,
        customerName: smsCustomerName(customer?.name),
      },
    });

    logger.debug(
      { paymentId: payment._id, appId: appData._id },
      "Arguments built",
    );

    if (request.channel === "email") {
      logger.debug(
        {
          paymentId: payment._id,
          appId: appData._id,
          channel: request.channel,
        },
        "Sending email",
      );

      const brand =
        await this.props.services.configurationService.getConfiguration(
          "brand",
        );

      const resolved = await resolveEmailTemplate(
        this.props.services.templatesService,
        settings.emailTemplateId,
        getPaymentLinksEmail(brand.language),
      );

      const { subject, body } = await renderResolvedEmailTemplate(
        resolved,
        args,
      );

      logger.debug(
        { paymentId: payment._id, appId: appData._id, subject },
        "Email content built",
      );

      await this.props.services.notificationService.sendEmail({
        email: {
          to: request.to,
          subject,
          body,
        },
        participantType: "customer",
        customerId: customer._id,
        handledBy: {
          key: "app_payment-links_admin.handlers.send-email" satisfies PaymentLinksAdminAllKeys,
          args: { name: customer.name },
        },
      });

      await this.props.services.paymentsService.updatePayment(
        payment._id,
        { sentToEmail: request.to } as Partial<PaymentLinkPayment>,
        systemEventSource,
      );

      logger.info(
        { paymentId: payment._id, to: request.to },
        "Payment link email sent",
      );

      return;
    }

    logger.debug(
      { paymentId: payment._id, appId: appData._id, channel: request.channel },
      "Sending SMS",
    );

    const smsOn = isSmsEnabled(settings.smsEnabled);
    if (!smsOn) {
      logger.error(
        { paymentId: payment._id, appId: appData._id },
        "SMS is disabled",
      );

      throw new ConnectedAppRequestError(
        "sms_disabled",
        { appId: appData._id },
        400,
      );
    }

    let body: string;
    const allowCustom = (
      await this.props.services.textMessageConfigurationService.getSmsMessagingAccess()
    ).allowCustomTemplates;

    if (isPlatformSmsCountry(request.to)) {
      const builtIn = template(
        getPaymentLinkSms(args.config.language),
        args,
        true,
      );

      const stored =
        allowCustom && settings.smsTemplateId
          ? await this.props.services.templatesService.getTemplate(
              settings.smsTemplateId,
            )
          : null;

      body =
        stored?.type === "text-message"
          ? templateSafeWithError(stored.value as string, args, true)
          : allowCustom
            ? builtIn
            : appendSharedPoolSuffix(builtIn);
    } else if (allowCustom && settings.smsTemplateId) {
      const smsTemplate =
        await this.props.services.templatesService.getTemplate(
          settings.smsTemplateId,
        );

      if (!smsTemplate || smsTemplate.type !== "text-message") {
        throw new ConnectedAppRequestError(
          "sms_template_invalid",
          { templateId: settings.smsTemplateId },
          400,
        );
      }

      body = templateSafeWithError(smsTemplate.value as string, args, true);
    } else {
      throw new ConnectedAppRequestError(
        "sms_template_missing",
        { appId: appData._id },
        400,
      );
    }

    await this.props.services.notificationService.sendTextMessage({
      phone: request.to,
      body,
      participantType: "customer",
      customerId: customer._id,
      handledBy: {
        key: "app_payment-links_admin.handlers.send-sms" satisfies PaymentLinksAdminAllKeys,
        args: { name: customer.name },
      },
    });

    await this.props.services.paymentsService.updatePayment(
      payment._id,
      { sentToPhone: request.to } as Partial<PaymentLinkPayment>,
      systemEventSource,
    );

    logger.info(
      { paymentId: payment._id, to: request.to },
      "Payment link SMS sent",
    );
  }

  public async cancelPaymentLink(
    _appData: ConnectedAppData,
    _payment: Payment,
  ): Promise<void> {
    // Caller updates payment status to cancelled.
  }

  public async onEvent(
    appData: ConnectedAppData,
    envelope: EventEnvelope,
  ): Promise<void> {
    const logger = this.loggerFactory("onEvent");
    logger.debug({ appId: appData._id, envelope }, "Handling event");

    if (envelope.type !== PAYMENT_INTENT_PAID_EVENT_TYPE) {
      logger.debug({ appId: appData._id, envelope }, "Skipping event");
      return;
    }

    const { intent } = envelope.payload as PaymentIntentPaidPayload;
    const request = intent.request as {
      source?: string;
      sourceId?: string;
      amount?: number;
      tipAmount?: number;
    };

    if (request.source !== "payment-link" || !request.sourceId) {
      logger.debug(
        { appId: appData._id, envelope },
        "Skipping event (not payment link)",
      );

      return;
    }

    logger.debug(
      {
        appId: appData._id,
        intentId: intent._id,
        sourceId: request.sourceId,
      },
      "Handling payment-intent.paid for payment link",
    );

    let payment =
      (await this.props.services.paymentsService.getPayment(
        request.sourceId,
      )) ?? null;

    if (!payment || payment.method !== "payment-link") {
      logger.debug(
        { sourceId: request.sourceId, intentId: intent._id },
        "Payment link payment not found, checking by intent id",
      );

      payment = await this.getPaymentByIntentId(intent._id);
    }

    if (!payment || payment.method !== "payment-link") {
      logger.warn(
        { sourceId: request.sourceId, intentId: intent._id },
        "Payment link payment not found for paid intent",
      );

      return;
    }

    if (payment.status !== "pending") {
      logger.debug(
        { paymentId: payment._id, status: payment.status },
        "Payment already settled, skipping",
      );

      return;
    }

    logger.debug(
      { paymentId: payment._id, intentId: intent._id },
      "Payment link payment found, updating status to paid",
    );

    const tipAmount =
      typeof request.tipAmount === "number" && request.tipAmount > 0
        ? request.tipAmount
        : undefined;

    const paidAmount =
      typeof intent.amount === "number" && intent.amount > 0
        ? intent.amount
        : payment.amount;

    const paidPayment = await this.markPaymentLinkPaidIfPending(
      appData,
      payment._id,
      {
        paidAt: intent.paidAt ?? new Date(),
        amount: paidAmount,
        tipAmount,
        intentId: intent._id,
        processorAppId: intent.appId,
        processorAppName: intent.appName,
        externalId: intent.externalId,
        fees: intent.fees,
      },
      customerEventSource(payment.customerId),
    );

    if (!paidPayment) {
      logger.debug(
        { paymentId: payment._id, intentId: intent._id },
        "Payment already marked paid by another path",
      );

      return;
    }

    logger.info(
      { paymentId: payment._id, intentId: intent._id },
      "Payment link marked paid from intent",
    );
  }

  public async processAppCall(
    appData: ConnectedAppData,
    slug: string[],
    request: ApiRequest,
  ): Promise<ApiResponse> {
    const action = slug.join("/");
    const logger = this.loggerFactory("processAppCall");
    logger.debug(
      { appId: appData._id, action, method: request.method },
      "Processing Payment Links app call",
    );

    if (request.method === "GET" && slug[0] === "public" && slug[1]) {
      return this.handlePublicLoad(appData, slug[1], request);
    }

    if (request.method === "POST" && action === "verify-contact") {
      return this.handleVerifyContact(appData, request);
    }

    if (request.method === "POST" && action === "intent") {
      return this.handleIntent(appData, request);
    }

    if (request.method === "POST" && action === "complete") {
      return this.handleComplete(appData, request);
    }

    logger.warn(
      { appId: appData._id, action, method: request.method },
      "Unknown action",
    );

    return Response.json(
      { success: false, error: "not_found" },
      { status: 404 },
    );
  }

  private async handlePublicLoad(
    appData: ConnectedAppData,
    publicId: string,
    request: ApiRequest,
  ): Promise<Response> {
    const logger = this.loggerFactory("handlePublicLoad");
    logger.debug({ appId: appData._id, publicId }, "Loading payment link");

    const payment = await this.getPaymentByPublicId(publicId);
    if (!payment) {
      logger.warn({ publicId }, "Payment not found by publicId");
      return Response.json(
        { success: false, code: "not_found" },
        { status: 404 },
      );
    }

    const settings = (appData.data ?? {}) as PaymentLinksSettings;
    const expired =
      !!payment.expiresAt && payment.expiresAt.getTime() < Date.now();

    const verification = settings.verification ?? "none";
    const verified = await this.isVerified(
      appData,
      payment,
      verification,
      request,
    );

    logger.debug({ appId: appData._id, publicId }, "Payment link loaded");

    const { brand, general } =
      await this.props.services.configurationService.getConfigurations(
        "brand",
        "general",
      );

    logger.debug({ appId: appData._id }, "Configuration loaded");

    return Response.json({
      success: true,
      payment: {
        publicId: payment.publicId,
        amount: payment.amount,
        amountFormatted: formatAmountWithCurrency(
          payment.amount,
          brand.language,
          general.currency,
        ),
        description: payment.description,
        type: payment.type,
        status:
          expired && payment.status === "pending" ? "expired" : payment.status,
        expiresAt: payment.expiresAt,
      },
      tips: {
        enabled: !!settings.tipsEnabled,
        presets: (settings.tipPresets ?? []).filter(
          (value) => typeof value === "number" && value > 0 && value <= 100,
        ),
      },
      verification,
      verified,
    });
  }

  private async handleVerifyContact(
    appData: ConnectedAppData,
    request: ApiRequest,
  ): Promise<Response> {
    const logger = this.loggerFactory("handleVerifyContact");
    logger.debug({ appId: appData._id }, "Verifying contact");

    const body = await request.json();
    const publicId =
      typeof body?.publicId === "string" ? body.publicId : undefined;

    const email = normalizeEmail(body?.email);
    const phone = normalizePhone(body?.phone);

    logger.debug(
      { appId: appData._id, publicId, email, phone },
      "Contact verification request received",
    );

    if (!publicId || (!email && !phone)) {
      logger.debug(
        { appId: appData._id, publicId, email, phone },
        "Invalid body",
      );

      return Response.json(
        { success: false, code: "invalid_body" },
        { status: 400 },
      );
    }

    const settings = (appData.data ?? {}) as PaymentLinksSettings;
    if ((settings.verification ?? "none") !== "contact-match") {
      logger.debug(
        { appId: appData._id, publicId, email, phone },
        "Verification not required",
      );

      return Response.json(
        { success: false, code: "verification_not_required" },
        { status: 400 },
      );
    }

    const payment = await this.getPaymentByPublicId(publicId);
    if (!payment) {
      logger.debug({ appId: appData._id, publicId }, "Payment link not found");
      return Response.json(
        { success: false, code: "not_found" },
        { status: 404 },
      );
    }

    logger.debug(
      { appId: appData._id, publicId, payment },
      "Payment link found",
    );

    const customer = await this.props.services.customersService.getCustomer(
      payment.customerId,
    );

    if (!customer) {
      logger.debug({ appId: appData._id, publicId }, "Customer not found");
      return Response.json(
        { success: false, code: "customer_not_found" },
        { status: 404 },
      );
    }

    logger.debug({ appId: appData._id, publicId, customer }, "Customer found");
    const emailMatch = !!email && normalizeEmail(customer.email) === email;
    const phoneMatch = !!phone && normalizePhone(customer.phone) === phone;

    logger.debug(
      { appId: appData._id, publicId, emailMatch, phoneMatch },
      "Contact match check",
    );

    if (!emailMatch && !phoneMatch) {
      logger.debug({ publicId }, "Contact match failed");
      return Response.json(
        { success: false, code: "mismatch" },
        { status: 403 },
      );
    }

    logger.debug({ appId: appData._id, publicId }, "Contact match successful");
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": verifiedCookieHeader(publicId),
      },
    });
  }

  private async handleIntent(
    appData: ConnectedAppData,
    request: ApiRequest,
  ): Promise<Response> {
    const logger = this.loggerFactory("handleIntent");
    logger.debug({ appId: appData._id }, "Creating payment link intent");

    const body = await request.json();
    const publicId =
      typeof body?.publicId === "string" ? body.publicId : undefined;

    const tipAmountRaw =
      typeof body?.tipAmount === "number" ? body.tipAmount : 0;

    const tipAmount =
      Number.isFinite(tipAmountRaw) && tipAmountRaw > 0
        ? Math.round(tipAmountRaw * 100) / 100
        : 0;

    if (!publicId) {
      logger.debug({ appId: appData._id, publicId }, "Invalid body");
      return Response.json(
        { success: false, code: "invalid_body" },
        { status: 400 },
      );
    }

    const payment = await this.getPaymentByPublicId(publicId);
    if (!payment) {
      logger.debug({ appId: appData._id, publicId }, "Payment link not found");
      return Response.json(
        { success: false, code: "not_found" },
        { status: 404 },
      );
    }

    if (payment.status !== "pending") {
      logger.debug(
        { appId: appData._id, publicId, status: payment.status },
        "Payment link not pending",
      );

      return Response.json(
        { success: false, code: "not_payable", status: payment.status },
        { status: 400 },
      );
    }

    if (payment.expiresAt && payment.expiresAt.getTime() < Date.now()) {
      logger.debug({ appId: appData._id, publicId }, "Payment link expired");
      return Response.json(
        { success: false, code: "expired" },
        { status: 400 },
      );
    }

    logger.debug({ appId: appData._id, publicId }, "Payment link verified");

    const settings = (appData.data ?? {}) as PaymentLinksSettings;
    const verification = settings.verification ?? "none";
    const verified = await this.isVerified(
      appData,
      payment,
      verification,
      request,
    );

    if (!verified) {
      logger.warn({ appId: appData._id, publicId }, "Verification required");
      return Response.json(
        { success: false, code: "verification_required" },
        { status: 401 },
      );
    }

    const organization =
      await this.props.services.organizationService.getOrganization();

    const planTier = resolvePlanTierFromOrganization(organization);
    if (!canUseFeature(planTier, "payments")) {
      logger.warn(
        { appId: appData._id, publicId },
        "Subscription upgrade required",
      );

      return Response.json(
        { success: false, code: "subscription_upgrade_required" },
        { status: 402 },
      );
    }

    const defaultApps =
      await this.props.services.configurationService.getConfiguration(
        "defaultApps",
      );

    const paymentAppId = defaultApps?.paymentAppId;
    if (!paymentAppId) {
      logger.debug("Default payment app is not configured");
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
    const tipsEnabled = !!settings.tipsEnabled;
    const baseAmount = payment.amount;
    const resolvedTipAmount = tipsEnabled ? tipAmount : 0;
    const chargeAmount =
      Math.round((baseAmount + resolvedTipAmount) * 100) / 100;

    const intentUpdate = {
      amount: chargeAmount,
      appId: app._id,
      appName: app.name,
      customerId: payment.customerId,
      appointmentId: payment.appointmentId,
      type: "purchase",
      request: {
        amount: baseAmount,
        tipAmount: resolvedTipAmount > 0 ? resolvedTipAmount : undefined,
        source: "payment-link",
        sourceId: payment._id,
      },
    } satisfies Omit<PaymentIntentUpdateModel, "status">;

    logger.debug(
      { appId: appData._id, publicId, intentUpdate },
      "Intent update built",
    );

    const intentResult = payment.intentId
      ? await this.props.services.paymentsService.updateIntent(
          payment.intentId,
          { ...intentUpdate, status: "created" },
        )
      : await this.props.services.paymentsService.createIntent(intentUpdate);

    logger.debug(
      {
        appId: appData._id,
        publicId,
        intentResult,
        isUpdate: !!payment.intentId,
      },
      "Intent updated or created",
    );

    if (!payment.intentId || payment.intentId !== intentResult._id) {
      logger.debug(
        { appId: appData._id, publicId, intentId: intentResult._id },
        "Updating payment intent id",
      );

      await this.props.services.paymentsService.updatePayment(
        payment._id,
        { intentId: intentResult._id } as Partial<PaymentLinkPayment>,
        systemEventSource,
      );
    }

    const { request: _, ...intent } = intentResult;

    logger.info(
      { paymentId: payment._id, intentId: intent._id },
      "Payment link intent created",
    );

    return Response.json({
      formProps,
      intent,
      amount: chargeAmount,
      amountPaid: 0,
      amountTotal: chargeAmount,
      isFixedAmount: true,
      tipAmount: resolvedTipAmount,
      baseAmount,
    } satisfies CollectPayment & {
      tipAmount: number;
      baseAmount: number;
    });
  }

  private async handleComplete(
    appData: ConnectedAppData,
    request: ApiRequest,
  ): Promise<Response> {
    const logger = this.loggerFactory("handleComplete");
    logger.debug({ appId: appData._id }, "Completing payment link");

    const body = await request.json();
    const publicId =
      typeof body?.publicId === "string" ? body.publicId : undefined;

    const intentId =
      typeof body?.intentId === "string" ? body.intentId : undefined;

    if (!publicId || !intentId) {
      logger.debug({ appId: appData._id, publicId, intentId }, "Invalid body");
      return Response.json(
        { success: false, code: "invalid_body" },
        { status: 400 },
      );
    }

    const payment = await this.getPaymentByPublicId(publicId);
    if (!payment) {
      logger.debug({ appId: appData._id, publicId }, "Payment link not found");
      return Response.json(
        { success: false, code: "not_found" },
        { status: 404 },
      );
    }

    const intent =
      await this.props.services.paymentsService.getIntent(intentId);

    if (!intent || intent.status !== "paid") {
      logger.debug(
        { appId: appData._id, publicId, intentId, intent },
        "Intent not paid",
      );

      return Response.json(
        { success: false, code: "intent_not_paid" },
        { status: 400 },
      );
    }

    if (payment.status === "pending") {
      logger.debug(
        { appId: appData._id, publicId, intentId },
        "Updating payment to paid",
      );

      const request = intent.request as {
        tipAmount?: number;
        amount?: number;
      };

      const tipAmount =
        typeof request.tipAmount === "number" && request.tipAmount > 0
          ? request.tipAmount
          : undefined;

      const paidAmount =
        typeof intent.amount === "number" && intent.amount > 0
          ? intent.amount
          : payment.amount;

      const paidPayment = await this.markPaymentLinkPaidIfPending(
        appData,
        payment._id,
        {
          paidAt: intent.paidAt ?? new Date(),
          amount: paidAmount,
          tipAmount,
          intentId: intent._id,
          processorAppId: intent.appId,
          processorAppName: intent.appName,
          externalId: intent.externalId,
          fees: intent.fees,
        },
        customerEventSource(payment.customerId),
      );

      if (paidPayment) {
        logger.info(
          { appId: appData._id, paymentId: payment._id, intentId },
          "Payment link completed",
        );
      } else {
        logger.debug(
          { appId: appData._id, paymentId: payment._id, intentId },
          "Payment already marked paid by another path",
        );
      }
    }

    return Response.json({ success: true });
  }

  private async isVerified(
    appData: ConnectedAppData,
    payment: PaymentLinkPayment,
    verification: PaymentLinksSettings["verification"],
    request: ApiRequest,
  ): Promise<boolean> {
    if (!verification || verification === "none") {
      return true;
    }

    if (verification === "contact-match") {
      const cookie = readCookieValue(
        request.headers.get("cookie"),
        PAYMENT_LINK_VERIFIED_COOKIE,
      );

      return cookie === payment.publicId;
    }

    const sessionToken = readCookieValue(
      request.headers.get("cookie"),
      CUSTOMER_SESSION_COOKIE,
    );

    const session =
      await this.props.services.customerAuthService.authorizeSession(
        sessionToken,
      );

    return (
      !!session &&
      session.organizationId === appData.organizationId &&
      session.customerId === payment.customerId
    );
  }

  private async getPaymentByPublicId(
    publicId: string,
  ): Promise<PaymentLinkPayment | null> {
    const db = await this.props.getDbConnection();
    const payment = await db.collection<Payment>(PAYMENTS_COLLECTION).findOne({
      organizationId: this.props.organizationId,
      method: "payment-link",
      publicId,
    });

    return (payment as PaymentLinkPayment | null) ?? null;
  }

  private async getPaymentByIntentId(
    intentId: string,
  ): Promise<PaymentLinkPayment | null> {
    const db = await this.props.getDbConnection();
    const payment = await db.collection<Payment>(PAYMENTS_COLLECTION).findOne({
      organizationId: this.props.organizationId,
      method: "payment-link",
      intentId,
    });

    return (payment as PaymentLinkPayment | null) ?? null;
  }

  private async markPaymentLinkPaidIfPending(
    appData: ConnectedAppData,
    paymentId: string,
    update: {
      paidAt: Date;
      amount: number;
      tipAmount?: number;
      intentId: string;
      processorAppId: string;
      processorAppName: string;
      externalId?: string;
      fees?: PaymentLinkPayment["fees"];
    },
    source: EventSource,
  ): Promise<PaymentLinkPayment | null> {
    const logger = this.loggerFactory("markPaymentLinkPaidIfPending");
    const $set: Partial<PaymentLinkPayment> & { updatedAt: Date } = {
      status: "paid",
      paidAt: update.paidAt,
      amount: update.amount,
      intentId: update.intentId,
      processorAppId: update.processorAppId,
      processorAppName: update.processorAppName,
      updatedAt: new Date(),
    };

    if (typeof update.tipAmount === "number") {
      $set.tipAmount = update.tipAmount;
    }

    if (update.externalId !== undefined) {
      $set.externalId = update.externalId;
    }

    if (update.fees !== undefined) {
      $set.fees = update.fees;
    }

    const db = await this.props.getDbConnection();
    const paidPayment = await db
      .collection<Payment>(PAYMENTS_COLLECTION)
      .findOneAndUpdate(
        {
          _id: paymentId,
          organizationId: this.props.organizationId,
          method: "payment-link",
          status: "pending",
        },
        { $set },
        { returnDocument: "after" },
      );

    if (!paidPayment || paidPayment.method !== "payment-link") {
      logger.debug({ paymentId }, "No pending payment-link row to mark paid");
      return null;
    }

    const payment = paidPayment as PaymentLinkPayment;

    await this.props.services.eventService.emit(
      PAYMENT_UPDATED_EVENT_TYPE,
      {
        payment,
        update: $set,
      } satisfies PaymentUpdatedPayload,
      source,
    );

    await this.emitPaymentPaid(appData, payment);
    return payment;
  }

  private async emitPaymentPaid(
    appData: ConnectedAppData,
    payment: PaymentLinkPayment,
  ): Promise<void> {
    const logger = this.loggerFactory("emitPaymentPaid");
    const payload: PaymentLinksPaymentPaidPayload = {
      appId: appData._id,
      payment,
    };

    try {
      await this.props.services.eventService.emit(
        PAYMENT_LINKS_PAYMENT_PAID_EVENT_TYPE,
        payload,
        customerEventSource(payment.customerId),
      );
    } catch (error) {
      logger.error(
        {
          paymentId: payment._id,
          error: error instanceof Error ? error.message : String(error),
        },
        "Failed to emit payment-links.payment.paid",
      );
    }
  }
}

export default PaymentLinksConnectedApp;
