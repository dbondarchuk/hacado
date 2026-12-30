"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { I18nText } from "@hacado/i18n/components";
import { useEffect, useState } from "react";
import type { GbpReviewSummary } from "../../models";
import { GOOGLE_REVIEWS_ARG } from "../../service/reviews-query";
import { GoogleBusinessProfileAdminAllKeys } from "../../translations/types";
import {
  GoogleReviewBlockItem,
  GoogleReviewsContainerComponent,
  GoogleReviewsContainerSkeleton,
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

export const GoogleReviewsContainerEditorWrapper = ({
  props,
  style,
  blockBase,
  restProps,
  appId,
  args,
}: Props) => {
  const children = props?.children ?? [];
  const arrayName = props?.arrayName || GOOGLE_REVIEWS_ARG;
  const [items, setItems] = useState<GoogleReviewBlockItem[]>([]);
  const [summary, setSummary] = useState<GbpReviewSummary | undefined>();
  const [mapsUri, setMapsUri] = useState<string | undefined>();
  const [reviewLink, setReviewLink] = useState<string | undefined>();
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
          items?: GoogleReviewBlockItem[];
          summary?: GbpReviewSummary;
          mapsUri?: string;
          reviewLink?: string;
        }>(appId, "reviews", {
          method: "GET",
          query: {
            take: props?.take ?? 6,
            sort: props?.sort ?? "newest",
            fiveStarOnly: props?.fiveStarOnly ? "1" : "0",
            withTextOnly: props?.withTextOnly ? "1" : "0",
          },
        });

        if (!cancelled) {
          setItems(result?.items ?? []);
          setSummary(result?.summary);
          setMapsUri(result?.mapsUri);
          setReviewLink(result?.reviewLink);
        }
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [
    appId,
    props?.take,
    props?.sort,
    props?.fiveStarOnly,
    props?.withTextOnly,
  ]);

  if (!appId) {
    return (
      <div className="flex flex-col gap-2 p-4 border border-dashed rounded-md">
        <div className="text-sm font-medium">
          <I18nText
            text={
              "app_google-business-profile_admin.block.empty.title" satisfies GoogleBusinessProfileAdminAllKeys
            }
          />
        </div>
        <p className="text-sm text-muted-foreground">
          <I18nText
            text={
              "app_google-business-profile_admin.block.empty.description" satisfies GoogleBusinessProfileAdminAllKeys
            }
          />
        </p>
      </div>
    );
  }

  if (loading && items.length === 0) {
    return (
      <GoogleReviewsContainerSkeleton
        take={props?.take}
        children={children}
        style={style}
        arrayName={arrayName}
        blockBase={blockBase}
        restProps={restProps}
        isEditor={true}
        appId={appId}
        args={args}
        mapsUri={mapsUri}
        reviewLink={reviewLink}
        summary={summary}
      />
    );
  }

  return (
    <GoogleReviewsContainerComponent
      items={items}
      children={children}
      style={style}
      arrayName={arrayName}
      blockBase={blockBase}
      restProps={restProps}
      isEditor={true}
      appId={appId}
      args={args}
      mapsUri={mapsUri}
      reviewLink={reviewLink}
      summary={summary}
    />
  );
};
