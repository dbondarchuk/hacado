"use client";

import {
  useCurrentBlock,
  useCurrentBlockId,
  useDispatchAction,
  useEditorArgs,
  useIsCurrentBlockOverlay,
  useIsSelectedBlock,
} from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { usePortalContext } from "@hacado/builder/portal";
import {
  BodyTextReader,
  EditableText,
  type RichTextValue,
} from "@hacado/rte-inline";
import React from "react";
import { coerceEmailTextValue } from "./coerce-value";
import { TextProps } from "./schema";
import { getEmailStyles } from "./styles";

export const TextEditor = ({ props, style }: TextProps) => {
  const currentBlock = useCurrentBlock<TextProps>();
  const dispatchAction = useDispatchAction();
  const variables = useEditorArgs();
  const colors = variables?.colors as Record<string, unknown> | undefined;
  const styles = getEmailStyles({ style }, colors);

  const currentBlockId = useCurrentBlockId();
  const overlayProps = useBlockEditor(currentBlockId);
  const { overlayHost } = usePortalContext();
  const isSelected = useIsSelectedBlock(currentBlockId);
  const isOverlay = useIsCurrentBlockOverlay();
  const [uploading, setUploading] = React.useState(false);
  const value = coerceEmailTextValue(
    currentBlock?.data?.props?.value ?? props?.value,
  );

  const previewValue = coerceEmailTextValue(props?.value ?? value);

  const dispatchValue = (value: RichTextValue) => {
    dispatchAction({
      type: "set-block-data",
      value: {
        blockId: currentBlock.id,
        data: {
          ...currentBlock.data,
          props: {
            ...currentBlock.data?.props,
            value,
          },
        },
      },
    });
  };

  return (
    <div {...overlayProps} style={styles} className="min-w-0 max-w-full">
      {(isSelected || uploading) && !isOverlay ? (
        <EditableText
          key={currentBlock.id}
          multiline
          appearance="email"
          value={value}
          onChange={dispatchValue}
          onUploadingChange={setUploading}
          onUploadComplete={dispatchValue}
          disabled={!isSelected}
          variables={variables}
          portalElement={overlayHost}
          className="w-full min-w-0 bg-transparent border-0 rounded-none h-auto p-0 leading-normal"
          usesAbsoluteUrl
        />
      ) : (
        <BodyTextReader
          appearance="email"
          value={previewValue}
          colors={colors}
        />
      )}
    </div>
  );
};
