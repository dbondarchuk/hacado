import { buildDemoTemplateArguments } from "@/app/api/templates/demo-arguments";
import { getWebsiteUrl } from "@/app/utils";
import { getInsightAccess } from "@/lib/avo/insight-access";
import { renderToStaticMarkup } from "@hacado/email-builder/static";
import { getLoggerFactory } from "@hacado/logger";
import {
  getInsightEmailAction,
  insightCollections,
  insightGiftCardArguments,
} from "@hacado/services/avo-insights";
import { getDbConnection } from "@hacado/services/database";
import type { InsightPreparation } from "@hacado/types/avo-insights";
import { getArguments } from "@hacado/utils/get-arguments";
import { templateSafeWithError } from "@hacado/utils/string";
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
  try {
    const { service, access, services } = await getInsightAccess();
    const preparation = await (await getDbConnection())
      .collection<InsightPreparation>(insightCollections.preparations)
      .findOne({
        _id: request.nextUrl.searchParams.get("id") ?? "",
        organizationId: service.organizationId,
        status: "ready",
      });

    if (!preparation) return new NextResponse(null, { status: 404 });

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
      const manageLink = customer
        ? await services.pagesService.findManageAppointmentUrl(websiteUrl!)
        : undefined;

      const args = customer
        ? getArguments({
            appointment,
            customer,
            config,
            locale: config.brand.language,
            websiteUrl: websiteUrl!,
            adminUrl: getAdminUrl(),
            additionalProperties: {
              manageLink,
              ...(giftCard
                ? { giftCard: insightGiftCardArguments(giftCard) }
                : {}),
              ...draft?.templateArguments,
            },
          })
        : await buildDemoTemplateArguments();

      const html = await renderToStaticMarkup({
        document: content as never,
        args,
      });

      const settings = data.settings as { subject?: string } | undefined;
      return NextResponse.json(
        {
          html,
          subject: templateSafeWithError(settings?.subject ?? "", args, true),
          args,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    return new NextResponse(null, { status: 404 });
  } catch (error) {
    getLoggerFactory("AvoInsightPreview")("render").error(
      { error },
      "Unable to render prepared material",
    );

    return new NextResponse(null, { status: 409 });
  }
}
