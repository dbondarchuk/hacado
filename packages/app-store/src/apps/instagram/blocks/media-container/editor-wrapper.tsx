"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { I18nText } from "@hacado/i18n/components";
import { useEffect, useState } from "react";
import { InstagramAdminAllKeys } from "../../translations/types";
import {
  InstagramBlockMediaItem,
  InstagramMediaContainerComponent,
  InstagramMediaContainerSkeleton,
} from "./component";
import { InstagramMediaContainerReaderProps } from "./schema";

type InstagramMediaContainerEditorWrapperProps = {
  props: InstagramMediaContainerReaderProps["props"];
  style: InstagramMediaContainerReaderProps["style"];
  blockBase?: { className?: string; id?: string };
  restProps: any;
  appId?: string;
  args?: any;
};

export const InstagramMediaContainerEditorWrapper = ({
  props,
  style,
  blockBase,
  restProps,
  appId,
  args,
}: InstagramMediaContainerEditorWrapperProps) => {
  const children = props?.children ?? [];
  const itemName = props?.itemName || "media";
  const [items, setItems] = useState<InstagramBlockMediaItem[]>([]);
  const [loading, setLoading] = useState(!!appId);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!appId) {
        setItems([]);
        return;
      }

      setLoading(true);
      try {
        const result = await appsApi.callAdminApp<{
          items?: InstagramBlockMediaItem[];
        }>(appId, "media", {
          method: "GET",
          query: {
            query: props?.query,
            mediaType: props?.mediaType ?? "both",
            sort: props?.sort ?? "newest",
            take: props?.take ?? 10,
            carousel: props?.carousel ?? "slides",
            videoDisplay: props?.videoDisplay ?? "video",
          },
        });

        if (!cancelled) {
          setItems(result?.items ?? []);
        }
      } catch {
        if (!cancelled) {
          setItems([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [
    appId,
    props?.query,
    props?.mediaType,
    props?.sort,
    props?.take,
    props?.carousel,
    props?.videoDisplay,
  ]);

  if (!appId) {
    return (
      <div className="flex flex-col gap-2 p-4 border border-dashed rounded-md">
        <div className="text-sm font-medium">
          <I18nText
            text={
              "app_instagram_admin.block.empty.title" satisfies InstagramAdminAllKeys
            }
          />
        </div>
        <p className="text-sm text-muted-foreground">
          <I18nText
            text={
              "app_instagram_admin.block.empty.description" satisfies InstagramAdminAllKeys
            }
          />
        </p>
      </div>
    );
  }

  if (loading && items.length === 0) {
    return (
      <InstagramMediaContainerSkeleton
        take={props?.take}
        children={children}
        style={style}
        itemName={itemName}
        blockBase={blockBase}
        restProps={restProps}
        isEditor={true}
        appId={appId}
        args={args}
      />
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
      isEditor={true}
      appId={appId}
      args={args}
    />
  );
};
