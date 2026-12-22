"use client";

import {
  useCurrentBlock,
  useDispatchAction,
  useEditorArgs,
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
import { InlineTextProps } from "./schema";
import { styles } from "./styles";

export function InlineTextEditor({ props, style }: InlineTextProps) {
  const t = useI18n("builder");
  const args = useEditorArgs();
  const currentBlock = useCurrentBlock<InlineTextProps>();
  const value = currentBlock?.data?.props?.text;
  const dispatchAction = useDispatchAction();
  const onResize = useResizeBlockStyles();
  const overlayProps = useBlockEditor(currentBlock.id, onResize);

  const { overlayHost } = usePortalContext();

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
      <EditableText
        value={value ?? ""}
        onChange={onChange}
        placeholder={t("pageBuilder.blocks.inlineText.placeholder")}
        className={cn(className, base?.className)}
        id={base?.id}
        onClick={overlayProps.onClick}
        portalElement={overlayHost}
        variables={args}
        allowCatalogFonts
        editorRef={overlayProps.ref}
      />
    </>
  );
}
