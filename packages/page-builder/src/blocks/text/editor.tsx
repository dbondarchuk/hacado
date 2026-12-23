"use client";

import {
  useCurrentBlock,
  useDispatchAction,
  useEditorArgs,
  useIsCurrentBlockOverlay,
  useIsSelectedBlock,
} from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { usePortalContext } from "@hacado/builder/portal";
import { useI18n } from "@hacado/i18n/client";
import { BlockStyle, useClassName } from "@hacado/page-builder-base/helpers";
import {
  BodyTextReader,
  EditableText,
  type RichTextValue,
} from "@hacado/rte-inline";
import { richTextValueSchema } from "@hacado/rte-inline/schema";
import { cn } from "@hacado/ui/cn";
import { useDebounceCallback } from "@hacado/ui/hooks";
import React from "react";
import { TextProps } from "./schema";
import { styles } from "./styles";
import { getDefaults } from "./styles.default";

export const TextEditor = ({ props, style }: TextProps) => {
  const t = useI18n("builder");
  const currentBlock = useCurrentBlock<TextProps>();
  const variables = useEditorArgs();
  const overlayProps = useBlockEditor(currentBlock.id);
  const rawValue = currentBlock?.data?.props?.value;
  const value: RichTextValue = richTextValueSchema.safeParse(rawValue).success
    ? (rawValue as RichTextValue)
    : [{ type: "paragraph", content: [{ text: "" }] }];

  const empty =
    value.length === 0 ||
    (value.length === 1 &&
      value[0].type === "paragraph" &&
      (value[0].content ?? []).every((leaf) => !leaf.text && !leaf.break));

  const dispatchAction = useDispatchAction();
  const isSelected = useIsSelectedBlock(currentBlock?.id);
  const isOverlay = useIsCurrentBlockOverlay();
  const [uploading, setUploading] = React.useState(false);

  const shouldShowEditor = (isSelected || uploading) && !isOverlay;

  const dispatchValue = (value: any) => {
    dispatchAction({
      type: "set-block-data",
      value: {
        blockId: currentBlock.id,
        data: {
          ...currentBlock.data,
          props: { ...currentBlock.data?.props, value },
        },
      },
    });
  };

  const onChange = useDebounceCallback(
    (value: any) => {
      dispatchValue(value);
    },
    [dispatchAction, currentBlock],
    300,
  );

  const className = useClassName();
  const { overlayHost } = usePortalContext();
  const defaults = getDefaults({ props, style }, true);
  const base = currentBlock?.base;

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={style}
        defaults={defaults}
        isEditor
      />
      <div
        className={cn("w-full min-w-0 max-w-full", className, base?.className)}
        id={base?.id}
        {...overlayProps}
      >
        {shouldShowEditor ? (
          <EditableText
            multiline
            allowCatalogFonts
            disabled={!isSelected}
            onUploadingChange={setUploading}
            onUploadComplete={dispatchValue}
            key={currentBlock.id}
            value={value}
            variables={variables}
            onChange={onChange}
            className="w-full min-w-0 bg-transparent border-0 rounded-none h-auto p-0 border-none leading-normal md:leading-normal"
            portalElement={overlayHost}
          />
        ) : empty ? (
          <span style={{ opacity: 0.5 }}>
            {t("pageBuilder.blocks.inlineText.placeholder")}
          </span>
        ) : (
          <BodyTextReader value={value} imageZoom={false} />
        )}
      </div>
    </>
  );
};
