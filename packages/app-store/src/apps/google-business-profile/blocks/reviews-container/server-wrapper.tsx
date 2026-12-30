import { I18nText } from "@hacado/i18n/components";
import { getLoggerFactory } from "@hacado/logger";
import type { GbpReviewSummary } from "../../models";
import { googleReviewLinkArguments } from "../../service/mapping";
import { GOOGLE_REVIEWS_ARG } from "../../service/reviews-query";
import { GoogleBusinessProfileAdminAllKeys } from "../../translations/types";
import {
  GoogleReviewBlockItem,
  GoogleReviewsContainerComponent,
} from "./component";
import {
  googleReviewsJsonLd,
  serializeGoogleReviewsJsonLd,
  shouldGenerateReviewsJsonLd,
} from "./json-ld";
import { GoogleReviewsContainerReaderProps } from "./schema";

type Props = {
  props: GoogleReviewsContainerReaderProps["props"];
  style: GoogleReviewsContainerReaderProps["style"];
  blockBase?: { className?: string; id?: string };
  restProps: any;
  appId?: string;
  args?: any;
};

export const GoogleReviewsContainerServerWrapper = async ({
  props,
  style,
  blockBase,
  restProps,
  appId,
  args,
}: Props) => {
  const children = props?.children ?? [];
  const arrayName = props?.arrayName || GOOGLE_REVIEWS_ARG;

  if (!appId) {
    return (
      <div className="flex flex-col gap-2">
        <div className="text-red-500">
          <I18nText
            text={
              "app_google-business-profile_admin.block.empty.title" satisfies GoogleBusinessProfileAdminAllKeys
            }
          />
        </div>
        <p className="text-sm text-gray-500">
          <I18nText
            text={
              "app_google-business-profile_admin.block.empty.description" satisfies GoogleBusinessProfileAdminAllKeys
            }
          />
        </p>
      </div>
    );
  }

  const { headers } = await import("next/headers");
  const { ServicesContainer } = await import("@hacado/services");
  const headersList = await headers();
  const organizationId = headersList.get("x-organization-id") as string;
  let items: GoogleReviewBlockItem[] = [];
  let mapsUri: string | undefined;
  let reviewLink: string | undefined;
  let summary: GbpReviewSummary | undefined;
  let jsonLd: string | undefined;

  if (organizationId) {
    try {
      const services = ServicesContainer(organizationId);
      const { app, service } =
        await services.connectedAppsService.getAppService<{
          listReviews?: (
            appData: any,
            data: any,
          ) => Promise<{
            items?: GoogleReviewBlockItem[];
            summary?: GbpReviewSummary;
            mapsUri?: string;
            reviewLink?: string;
          }>;
        }>(appId);

      mapsUri = app?.data?.mapsUri;
      reviewLink = googleReviewLinkArguments(app?.data).reviewLink;
      const result = service.listReviews
        ? await service.listReviews(app, {
            take: props?.take ?? 6,
            sort: props?.sort ?? "newest",
            fiveStarOnly: props?.fiveStarOnly,
            withTextOnly: props?.withTextOnly,
          })
        : { items: [] };

      items = result.items ?? [];
      summary = "summary" in result ? result.summary : undefined;
      mapsUri = ("mapsUri" in result && result.mapsUri) || mapsUri;
      reviewLink = ("reviewLink" in result && result.reviewLink) || reviewLink;

      if (
        shouldGenerateReviewsJsonLd({
          enabled: props?.generateJsonLd,
          preview: args?.preview,
          summary,
          items,
        })
      ) {
        const organization =
          await services.organizationService.getOrganization();

        const businessName = args?.general?.name?.trim();

        if (organization && businessName) {
          const { getWebsiteUrl } = await import("@hacado/utils/website");
          jsonLd = serializeGoogleReviewsJsonLd(
            googleReviewsJsonLd({
              websiteUrl: getWebsiteUrl(organization),
              businessName,
              industry: args?.general?.industry,
              mapsUri,
              summary,
              items,
            }),
          );
        }
      }
    } catch (error) {
      getLoggerFactory("GoogleReviewsContainer")("render").error(
        { appId, error },
        "Failed to load Google reviews; rendering empty list",
      );
    }
  }

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      ) : null}
      <GoogleReviewsContainerComponent
        items={items}
        children={children}
        style={style}
        arrayName={arrayName}
        blockBase={blockBase}
        restProps={restProps}
        isEditor={false}
        appId={appId}
        args={args}
        mapsUri={mapsUri}
        reviewLink={reviewLink}
        summary={summary}
      />
    </>
  );
};
