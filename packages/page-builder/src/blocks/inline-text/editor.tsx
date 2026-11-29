"use client";

import {
  useCurrentBlock,
  useDispatchAction,
  useEditorArgs,
  useIsSelectedBlock,
  useSetSelectedBlockId,
} from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { usePortalContext } from "@hacado/builder/portal";
import { useI18n } from "@hacado/i18n/client";
import {
  BlockStyle,
  useClassName,
  useResizeBlockStyles,
} from "@hacado/page-builder-base/helpers";
import { EditableText, RichTextValue } from "@hacado/rte-inline";
import { cn } from "@hacado/ui/cn";
import { useDebounceCallback } from "@hacado/ui/hooks";
import { useCallback, useRef } from "react";
import { InlineTextProps } from "./schema";
import { styles } from "./styles";

export function InlineTextEditor({ props, style }: InlineTextProps) {
  const t = useI18n("builder");
  const ref = useRef<HTMLInputElement>(null);
  const args = useEditorArgs();
  const currentBlock = useCurrentBlock<InlineTextProps>();
  const value = currentBlock?.data?.props?.text;
  const dispatchAction = useDispatchAction();
  const setSelectedBlockId = useSetSelectedBlockId();
  const onResize = useResizeBlockStyles();
  // const setRef = useSetCurrentBlockRef();
  const overlayProps = useBlockEditor(currentBlock.id, onResize);

  const { document, overlayHost } = usePortalContext();

  const isSelected = useIsSelectedBlock(currentBlock?.id);

  const sanitizeConf = {
    allowedTags: [],
    allowedAttributes: {},
  };

  const onChange = useDebounceCallback(
    (value: RichTextValue) => {
      dispatchAction({
        type: "set-block-data",
        value: {
          blockId: currentBlock.id,
          data: {
            ...currentBlock.data,
            props: {
              ...currentBlock.data?.props,
              text: value,
            },
          },
        },
      });
    },
    [currentBlock, dispatchAction],
    300,
  );

  const handleKeyPress = useCallback((e: React.KeyboardEvent) => {
    const { key } = e;
    if (key === "Enter") {
      e.preventDefault();
      ref?.current?.blur();
      setSelectedBlockId(null);
    }
  }, []);

  const className = useClassName();
  const base = currentBlock.base;

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={style}
        isEditor
      />
      {/* {isSelected ? (
        <EditableText
          value={value ?? "Simple text"}
          onChange={onChange}
          placeholder={t("pageBuilder.blocks.inlineText.placeholder")}
          className={cn(className, base?.className)}
          id={base?.id}
          onClick={overlayProps.onClick}
          inline={true}
          variables={args}
          documentElement={document}
          ref={overlayProps.ref}
        />
      ) : (
        <StaticText
          value={value ?? "Simple text"}
          inline={true}
          className={cn(className, base?.className)}
          id={base?.id}
          onClick={overlayProps.onClick}
          ref={overlayProps.ref}
        />
      )} */}
      <EditableText
        value={value ?? ""}
        onChange={onChange}
        placeholder={t("pageBuilder.blocks.inlineText.placeholder")}
        className={cn(className, base?.className)}
        id={base?.id}
        onClick={overlayProps.onClick}
        inline={true}
        variables={args}
        documentElement={document}
        portalElement={overlayHost}
        allowCatalogFonts
        ref={overlayProps.ref}
      />
    </>
  );
}
