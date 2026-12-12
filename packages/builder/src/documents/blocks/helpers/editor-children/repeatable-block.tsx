"use client";

import { Fragment } from "react";
import { EditorBlock } from "../../../editor/block";
import {
  EditorArgsContext,
  useBlock,
  useEditorArgs,
  useEnableRepeatable,
} from "../../../editor/context";
import { EditorReaderBlock } from "../../../editor/editor-reader-block";
import {
  getRepeatableItems,
  repeatableItemArgs,
} from "../../../helpers/repeatable";
import { BlockFilterRuleResult } from "../../../types";

type EditorRepeatableBlockProps = {
  blockId: string;
  index: number;
  parentBlockId: string;
  parentProperty: string;
  allow?: BlockFilterRuleResult;
  additionalProps?: Record<string, any>;
  disableMove?: boolean;
  disableDelete?: boolean;
  disableClone?: boolean;
  disableDrag?: boolean;
  disableResize?: boolean;
  disableOverlay?: boolean;
  disableNavMenu?: boolean;
  childWrapper?: (props: { children: React.ReactNode }) => React.ReactNode;
};

/** First copy is the editable block; later copies are reader clones with item args. */
export const EditorRepeatableBlock = ({
  blockId,
  childWrapper,
  ...editorProps
}: EditorRepeatableBlockProps) => {
  const enableRepeatable = useEnableRepeatable();
  const block = useBlock(blockId);
  const args = useEditorArgs();
  const items = enableRepeatable ? getRepeatableItems(block, args) : null;
  const wrap = childWrapper ?? (({ children }) => children);

  if (items === null) {
    return (
      <>
        {wrap({
          children: <EditorBlock blockId={blockId} {...editorProps} />,
        })}
      </>
    );
  }

  return (
    <>
      {items.map((item, copyIndex) => {
        const itemArgs = repeatableItemArgs(
          args,
          block!.repeatable!.itemName,
          item,
          copyIndex,
        );

        return (
          <Fragment key={`${blockId}:${copyIndex}`}>
            <EditorArgsContext.Provider value={itemArgs}>
              {wrap({
                children:
                  copyIndex === 0 ? (
                    <EditorBlock blockId={blockId} {...editorProps} />
                  ) : (
                    <EditorReaderBlock blockId={blockId} />
                  ),
              })}
            </EditorArgsContext.Provider>
          </Fragment>
        );
      })}
    </>
  );
};
