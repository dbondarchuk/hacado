"use client";

import {
  EditorBlock,
  useBlockChildrenBlockIds,
  useCurrentBlock,
} from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { BlockStyle, useClassName } from "@hacado/page-builder-base/helpers";
import { cn } from "@hacado/ui/cn";
import { AboveHeaderProps } from "./schema";
import { styles } from "./styles";

export const AboveHeaderEditor = ({ style }: AboveHeaderProps) => {
  const block = useCurrentBlock<AboveHeaderProps>();
  const overlayProps = useBlockEditor(block.id);
  const contentId = useBlockChildrenBlockIds(block.id, "props.content")?.[0];
  const className = useClassName();

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div
        {...overlayProps}
        className={cn("relative w-full", className, block.base?.className)}
        id={block.base?.id}
      >
        {contentId && (
          <EditorBlock
            blockId={contentId}
            disableMove
            disableDelete
            disableClone
            disableDrag
            index={0}
            parentBlockId={block.id}
            parentProperty="content"
          />
        )}
      </div>
    </>
  );
};
