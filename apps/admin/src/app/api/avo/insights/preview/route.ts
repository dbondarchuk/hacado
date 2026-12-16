import { buildDemoTemplateArguments } from "@/app/api/templates/demo-arguments";
import { getWebsiteUrl } from "@/app/utils";
import { getInsightAccess } from "@/lib/avo/insight-access";
import { renderToStaticMarkup } from "@hacado/email-builder/static";
import { getLoggerFactory } from "@hacado/logger";
import { insightCollections } from "@hacado/services/avo-insights";
import { getDbConnection } from "@hacado/services/database";
import type { InsightPreparation } from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import { getArguments } from "@hacado/utils/get-arguments";
import { templateSafeWithError } from "@hacado/utils/string";
import { getAdminUrl } from "@hacado/utils/website";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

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
      const appointment = insightFactValue(insight.facts.appointmentId)
        ? await services.bookingService.getAppointment(
            String(insightFactValue(insight.facts.appointmentId)),
          )
        : null;

      const customer =
        appointment?.customer ??
        (insightFactValue(insight.facts.customerId)
          ? await services.customersService.getCustomer(
              String(insightFactValue(insight.facts.customerId)),
            )
          : null);

      const config = await services.configurationService.getConfigurations(
        "booking",
        "general",
        "brand",
        "social",
        "styling",
      );

      const args = customer
        ? getArguments({
            appointment,
            customer,
            config,
            locale: config.brand.language,
            websiteUrl: await getWebsiteUrl(),
            adminUrl: getAdminUrl(),
          })
        : await buildDemoTemplateArguments();

      const html = await renderToStaticMarkup({
        document: data.content as never,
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
