import { I18nText } from "@hacado/i18n/components";
import { getLoggerFactory } from "@hacado/logger";
import type { GbpReviewSummary } from "../../models";
import { GoogleBusinessProfileAdminAllKeys } from "../../translations/types";
import {
  GoogleReviewBlockItem,
  GoogleReviewsContainerComponent,
} from "./component";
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
  const itemName = props?.itemName || "review";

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
  let summary: GbpReviewSummary | undefined;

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
          }>;
        }>(appId);

      mapsUri = app?.data?.mapsUri;
      const result = service.listReviews
        ? await service.listReviews(app, {
            take: props?.take ?? 6,
            sort: props?.sort ?? "newest",
          })
        : { items: [] };

      items = result?.items ?? [];
      summary = result && "summary" in result ? result.summary : undefined;
    } catch (error) {
      getLoggerFactory("GoogleReviewsContainer")("render").error(
        { appId, error },
        "Failed to load Google reviews; rendering empty list",
      );
    }
  }

  return (
    <GoogleReviewsContainerComponent
      items={items}
      children={children}
      style={style}
      itemName={itemName}
      blockBase={blockBase}
      restProps={restProps}
      isEditor={false}
      appId={appId}
      args={args}
      mapsUri={mapsUri}
      summary={summary}
    />
  );
};
