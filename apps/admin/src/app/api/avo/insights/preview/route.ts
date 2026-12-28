import { buildDemoTemplateArguments } from "@/app/api/templates/demo-arguments";
import { getWebsiteUrl } from "@/app/utils";
import { getInsightAccess } from "@/lib/avo/insight-access";
import { renderToStaticMarkup } from "@hacado/email-builder/static";
import { getLoggerFactory } from "@hacado/logger";
import {
  collectEmailBindings,
  getInsightEmailAction,
  insightCollections,
  insightGiftCardArguments,
  mergeBindingArguments,
} from "@hacado/services/avo-insights";
import { getDbConnection } from "@hacado/services/database";
import type { InsightPreparation } from "@hacado/types/avo-insights";
import { formatArguments } from "@hacado/utils/format-arguments";
import { templateSafeWithError } from "@hacado/utils/string";
import { getTemplateArguments } from "@hacado/utils/template-arguments";
import { getAdminUrl } from "@hacado/utils/website";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Preview prepared insight material
 * description: "The content type and response depend on the prepared asset: email previews and page styling return JSON, while app assets return app-defined content."
 * parameters:
 *   - name: id
 *     in: query
 *     required: true
 *     schema:
 *       type: string
 *     description: Preparation ID.
 * responses:
 *   "200":
 *     description: Prepared material preview.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           additionalProperties: true
 *       application/octet-stream:
 *         schema:
 *           type: string
 *           format: binary
 *   "403":
 *     description: Asset access denied.
 *   "404":
 *     description: Preparation or preview not found.
 *   "409":
 *     description: Preview cannot be rendered.
 */
export async function GET(request: NextRequest) {
  let logger = getLoggerFactory("AvoInsightPreview")("render");
  logger.debug(
    { event: "function.enter" },
    "Insight material preview requested",
  );

  try {
    const { service, access, services } = await getInsightAccess();
    logger = getLoggerFactory(
      "AvoInsightPreview",
      service.organizationId,
    )("render");

    const preparation = await (await getDbConnection())
      .collection<InsightPreparation>(insightCollections.preparations)
      .findOne({
        _id: request.nextUrl.searchParams.get("id") ?? "",
        organizationId: service.organizationId,
        status: "ready",
      });

    if (!preparation) {
      logger.debug(
        { reason: "preparation_unavailable" },
        "Insight preview rejected",
      );

      return new NextResponse(null, { status: 404 });
    }

    logger.debug(
      {
        insightId: preparation.insightId,
        preparationId: preparation._id,
        asset: preparation.asset,
      },
      "Loading insight preview",
    );

    const insight = await service.get(
      preparation.insightId,
      access,
      false,
      true,
    );

    if (
      !(await service.allowedAssets(insight, access)).includes(
        preparation.asset,
      )
    ) {
      logger.debug(
        {
          insightId: insight._id,
          asset: preparation.asset,
          reason: "access_denied",
        },
        "Insight preview rejected",
      );

      return new NextResponse(null, { status: 403 });
    }

    const data = preparation.result?.data ?? {};
    if (preparation.asset === "page" || preparation.asset === "banner") {
      const styling =
        await services.configurationService.getConfiguration("styling");

      return NextResponse.json(styling, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    if (preparation.asset.startsWith("app:")) {
      const { previewPreparedAppAsset } = await import(
        "@hacado/services/avo-insights"
      );

      const preview = await previewPreparedAppAsset(
        services,
        preparation.asset,
        data,
      );

      return new NextResponse(new Uint8Array(preview.content), {
        headers: {
          "Content-Type": preview.contentType,
          "Cache-Control": "private, no-store",
        },
      });
    }

    if (preparation.asset === "email") {
      const draft =
        insight.status === "active" &&
        insight.revision === preparation.revision &&
        +new Date(insight.expiresAt) > Date.now() &&
        getInsightEmailAction(insight) === "customer-message"
          ? await service.emailDraft(preparation._id, access, false)
          : undefined;

      const content = draft?.message.content ?? data.content;
      const settings = data.settings as { subject?: string } | undefined;
      const bindings = await collectEmailBindings(
        {
          service,
          access,
          insight,
          preparation,
          customerId:
            insight.target.type === "customer" ||
            insight.target.type === "appointment"
              ? insight.target.customerId
              : undefined,
        },
        [settings?.subject, content],
        true,
      );

      const bindingArguments = mergeBindingArguments(bindings);

      const appointment =
        insight.target?.type === "appointment"
          ? await services.bookingService.getAppointment(
              insight.target.appointmentId,
            )
          : null;

      const customer =
        appointment?.customer ??
        (insight.target?.type === "customer" ||
        insight.target?.type === "appointment"
          ? await services.customersService.getCustomer(
              insight.target.customerId,
            )
          : null);

      const giftCard =
        insight.target?.type === "customer" && insight.target.giftCardId
          ? await services.giftCardsService.getGiftCard(
              insight.target.giftCardId,
            )
          : undefined;

      if (
        insight.target?.type === "customer" &&
        insight.target.giftCardId &&
        (!giftCard || giftCard.customerId !== insight.target.customerId)
      ) {
        logger.debug(
          { insightId: insight._id, reason: "gift_card_changed" },
          "Insight preview rejected",
        );

        return new NextResponse(null, { status: 409 });
      }

      const config = await services.configurationService.getConfigurations(
        "booking",
        "general",
        "brand",
        "social",
        "styling",
      );

      const websiteUrl = customer ? await getWebsiteUrl() : undefined;
      const args = customer
        ? await getTemplateArguments(
            services,
            {
              appointment,
              customer,
              config,
              locale: config.brand.language,
              websiteUrl: websiteUrl!,
              adminUrl: getAdminUrl(),
              additionalProperties: {
                ...(giftCard
                  ? { giftCard: insightGiftCardArguments(giftCard) }
                  : {}),
              },
            },
            { mode: "preview" },
          )
        : await buildDemoTemplateArguments();

      const formattedBindings = formatArguments(
        bindingArguments,
        config.brand.language,
        config.general.currency,
        config.general.country,
        config.general.timeZone,
      );

      if (
        Object.keys(formattedBindings).some((key) => Object.hasOwn(args, key))
      ) {
        throw new Error(
          "A material template variable conflicts with existing email arguments",
        );
      }

      Object.assign(args, formattedBindings);

      const html = await renderToStaticMarkup({
        document: content as never,
        args,
      });

      return NextResponse.json(
        {
          html,
          subject: templateSafeWithError(settings?.subject ?? "", args, true),
          args,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    logger.debug(
      {
        insightId: insight._id,
        asset: preparation.asset,
        reason: "unsupported_asset",
      },
      "Insight preview unavailable",
    );

    return new NextResponse(null, { status: 404 });
  } catch (error) {
    logger.error({ err: error }, "Unable to render prepared material");

    return new NextResponse(null, { status: 409 });
  }
}
