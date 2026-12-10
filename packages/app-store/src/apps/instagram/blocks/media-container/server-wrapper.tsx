import { I18nText } from "@hacado/i18n/components";
import { getLoggerFactory } from "@hacado/logger";
import { InstagramAdminAllKeys } from "../../translations/types";
import {
  InstagramBlockMediaItem,
  InstagramMediaContainerComponent,
} from "./component";
import { InstagramMediaContainerReaderProps } from "./schema";

type InstagramMediaContainerServerWrapperProps = {
  props: InstagramMediaContainerReaderProps["props"];
  style: InstagramMediaContainerReaderProps["style"];
  blockBase?: { className?: string; id?: string };
  restProps: any;
  appId?: string;
  args?: any;
};

export const InstagramMediaContainerServerWrapper = async ({
  props,
  style,
  blockBase,
  restProps,
  appId,
  args,
}: InstagramMediaContainerServerWrapperProps) => {
  const children = props?.children ?? [];
  const itemName = props?.itemName || "media";

  if (!appId) {
    return (
      <div className="flex flex-col gap-2">
        <div className="text-red-500">
          <I18nText
            text={
              "app_instagram_admin.block.empty.title" satisfies InstagramAdminAllKeys
            }
          />
        </div>
        <p className="text-sm text-gray-500">
          <I18nText
            text={
              "app_instagram_admin.block.empty.description" satisfies InstagramAdminAllKeys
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

  if (!organizationId) {
    return (
      <InstagramMediaContainerComponent
        items={[]}
        children={children}
        style={style}
        itemName={itemName}
        blockBase={blockBase}
        restProps={restProps}
        isEditor={false}
        appId={appId}
        args={args}
      />
    );
  }

  let items: InstagramBlockMediaItem[] = [];

  try {
    const services = ServicesContainer(organizationId);
    const { app, service } = await services.connectedAppsService.getAppService<{
      processRequest?: (
        appData: any,
        data: any,
      ) => Promise<{ items?: InstagramBlockMediaItem[] }>;
    }>(appId);

    const result = service.processRequest
      ? await service.processRequest(app, {
          type: "listMedia",
          query: props?.query,
          mediaType: props?.mediaType ?? "both",
          sort: props?.sort ?? "newest",
          take: props?.take ?? 10,
          carousel: props?.carousel ?? "slides",
          videoDisplay: props?.videoDisplay ?? "video",
        })
      : { items: [] };

    items = result?.items ?? [];
  } catch (error) {
    getLoggerFactory("InstagramMediaContainer")("render").error(
      { appId, error },
      "Failed to load Instagram media; rendering empty gallery",
    );
  }

  return (
    <InstagramMediaContainerComponent
      items={items}
      children={children}
      style={style}
      itemName={itemName}
      blockBase={blockBase}
      restProps={restProps}
      isEditor={false}
      appId={appId}
      args={args}
    />
  );
};
