"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { EditorChildren } from "@hacado/builder/blocks";
import {
  EditorArgsContext,
  useCurrentBlock,
  useEditorArgs,
  useIsSelectedBlock,
} from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { useI18n } from "@hacado/i18n/client";
import { BlockStyle, useClassName } from "@hacado/page-builder-base/helpers";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import { useEffect, useMemo, useState } from "react";
import type { GbpReviewSummary } from "../../models";
import {
  GOOGLE_REVIEW_ITEM_NAME,
  GOOGLE_REVIEWS_ARG,
} from "../../service/reviews-query";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../../translations/types";
import {
  createPendingGoogleReviews,
  GoogleReviewBlockItem,
  withPendingScope,
} from "./component";
import { GoogleReviewsContainerProps } from "./schema";

export const GoogleReviewsContainerEditor = ({
  props,
}: GoogleReviewsContainerProps) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const currentBlock = useCurrentBlock<GoogleReviewsContainerProps>();
  const isSelected = useIsSelectedBlock(currentBlock.id);
  const overlayProps = useBlockEditor(currentBlock.id);
  const existingArgs = useEditorArgs();
  const className = useClassName();
  const base = currentBlock.base;
  const appId = currentBlock?.metadata?.gbpAppId;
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
        setLoading(false);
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

  const isPending = loading && items.length === 0;
  const displayItems = useMemo(
    () =>
      (isPending ? createPendingGoogleReviews(props?.take ?? 6) : items).map(
        (item, index) => ({ ...item, index: index + 1 }),
      ),
    [isPending, items, props?.take],
  );

  const providerArgs = useMemo(() => {
    const args = {
      ...existingArgs,
      [arrayName]: displayItems,
      gbpAppId: appId ?? existingArgs?.gbpAppId,
      mapsUri: mapsUri ?? existingArgs?.mapsUri,
      reviewLink: reviewLink ?? existingArgs?.reviewLink,
      reviewSummary: summary ?? existingArgs?.reviewSummary,
    };

    return isPending ? withPendingScope(args, GOOGLE_REVIEW_ITEM_NAME) : args;
  }, [
    existingArgs,
    appId,
    isPending,
    displayItems,
    arrayName,
    mapsUri,
    reviewLink,
    summary,
  ]);

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={currentBlock.data?.style}
      />
      <div
        className={cn("relative", className, base?.className)}
        id={base?.id}
        {...overlayProps}
      >
        <div
          className={cn(
            "absolute -bottom-6 left-0 z-10 bg-muted p-1 rounded-md text-muted-foreground text-xs",
            isSelected ? "absolute" : "hidden",
          )}
        >
          {t("block.reviewsContainer.displayName")} · {arrayName}
          {!appId ? ` · ${t("block.empty.title")}` : null}
        </div>
        <EditorArgsContext.Provider value={providerArgs}>
          <EditorChildren blockId={currentBlock.id} property="props" />
        </EditorArgsContext.Provider>
      </div>
    </>
  );
};
