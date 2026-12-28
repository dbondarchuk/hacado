"use client";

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
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../../translations/types";
import { GoogleReviewsContainerEditorWrapper } from "./editor-wrapper";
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
  const itemName = props?.itemName || "review";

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
          {t("block.reviewsContainer.displayName")} · {itemName}
          {!appId ? ` · ${t("block.empty.title")}` : null}
        </div>
        <EditorArgsContext.Provider value={existingArgs}>
          <GoogleReviewsContainerEditorWrapper
            props={props}
            style={currentBlock.data?.style}
            blockBase={base}
            restProps={{}}
            appId={appId}
            args={existingArgs}
          />
          <EditorChildren blockId={currentBlock.id} property="props" />
        </EditorArgsContext.Provider>
      </div>
    </>
  );
};
