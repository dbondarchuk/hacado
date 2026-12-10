"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { EditorChildren } from "@hacado/builder/blocks";
import {
  EditorArgsContext,
  EditorReaderChildrenBlock,
  useCurrentBlock,
  useEditorArgs,
  useIsSelectedBlock,
} from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { useI18n } from "@hacado/i18n/client";
import { BlockStyle, useClassName } from "@hacado/page-builder-base/helpers";
import { cn } from "@hacado/ui/cn";
import { useEffect, useMemo, useState } from "react";
import {
  InstagramAdminKeys,
  InstagramAdminNamespace,
  instagramAdminNamespace,
} from "../../translations/types";
import {
  createPendingInstagramItems,
  InstagramBlockMediaItem,
  instagramItemArgs,
  withPendingScope,
} from "./component";
import { InstagramMediaContainerProps, styles } from "./schema";

const ADDITIONAL_RENDERERS = 20;

export const InstagramMediaContainerEditor = ({
  props,
}: InstagramMediaContainerProps) => {
  const t = useI18n<InstagramAdminNamespace, InstagramAdminKeys>(
    instagramAdminNamespace,
  );

  const currentBlock = useCurrentBlock<InstagramMediaContainerProps>();
  const isSelected = useIsSelectedBlock(currentBlock.id);
  const overlayProps = useBlockEditor(currentBlock.id);
  const existingArgs = useEditorArgs();
  const className = useClassName();
  const base = currentBlock.base;
  const metadata = currentBlock?.metadata;
  const appId = metadata?.instagramAppId;
  const itemName = props?.itemName || "media";
  const [items, setItems] = useState<InstagramBlockMediaItem[]>([]);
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
        const result = await appsApi.processRequest<{
          items?: InstagramBlockMediaItem[];
        }>(appId, {
          type: "listMedia",
          query: props?.query,
          mediaType: props?.mediaType ?? "both",
          sort: props?.sort ?? "newest",
          take: props?.take ?? 10,
          carousel: props?.carousel ?? "slides",
          videoDisplay: props?.videoDisplay ?? "video",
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

  const isPending = loading && items.length === 0;
  const displayItems = useMemo(
    () => (isPending ? createPendingInstagramItems(1) : items),
    [isPending, items],
  );

  const baseArgs = useMemo(() => {
    const args = {
      ...existingArgs,
      instagramAppId: appId ?? existingArgs?.instagramAppId,
    };

    return isPending ? withPendingScope(args, itemName) : args;
  }, [existingArgs, itemName, appId, isPending]);

  const extendedArgs = useMemo(
    () => instagramItemArgs(baseArgs, itemName, displayItems[0], 0),
    [baseArgs, itemName, displayItems],
  );

  const take = props?.take ?? 10;
  const additionalRenderers = Math.max(
    0,
    Math.min(ADDITIONAL_RENDERERS, Math.max(0, (items.length || take) - 1)),
  );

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
          {t("block.mediaContainer.displayName")} · {itemName}
          {!appId ? ` · ${t("block.empty.title")}` : null}
        </div>
        <EditorArgsContext.Provider value={extendedArgs}>
          <EditorChildren blockId={currentBlock.id} property="props" />
          {Array.from({ length: additionalRenderers }).map((_, index) => (
            <EditorArgsContext.Provider
              key={index}
              value={instagramItemArgs(
                baseArgs,
                itemName,
                displayItems[index + 1] ?? displayItems[0],
                index + 1,
              )}
            >
              <EditorReaderChildrenBlock
                blockId={currentBlock.id}
                property="props"
              />
            </EditorArgsContext.Provider>
          ))}
        </EditorArgsContext.Provider>
      </div>
    </>
  );
};
