import { Fragment, memo, useMemo } from "react";
import { getRepeatableItems, repeatableItemArgs } from "../helpers/repeatable";
import { getReaderBlockRenderer } from "../reader/block";
import {
  EditorArgsContext,
  useBlockChildrenBlockIds,
  useDocumentBlock,
  useEditorArgs,
  useEnableRepeatable,
  useReaderBlocks,
} from "./context";

export const EditorReaderBlock = memo(({ blockId }: { blockId: string }) => {
  const block = useDocumentBlock(blockId);
  const blocks = useReaderBlocks();
  const args = useEditorArgs();

  const ReaderBlock = useMemo(() => {
    return getReaderBlockRenderer(blocks);
  }, [blocks]);

  if (!block) return null;

  return (
    <ReaderBlock block={block} args={args} isEditor ReaderBlock={ReaderBlock} />
  );
});

const EditorReaderRepeatableBlock = memo(({ blockId }: { blockId: string }) => {
  const enableRepeatable = useEnableRepeatable();
  const block = useDocumentBlock(blockId);
  const args = useEditorArgs();
  const items = enableRepeatable ? getRepeatableItems(block, args) : null;

  if (items === null) {
    return <EditorReaderBlock blockId={blockId} />;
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
              <EditorReaderBlock blockId={blockId} />
            </EditorArgsContext.Provider>
          </Fragment>
        );
      })}
    </>
  );
});

export const EditorReaderChildrenBlock = memo(
  ({ blockId, property }: { blockId: string; property: string }) => {
    const childrenIds = useBlockChildrenBlockIds(blockId, property);
    return (
      <>
        {childrenIds?.map((childId) => (
          <EditorReaderRepeatableBlock key={childId} blockId={childId} />
        ))}
      </>
    );
  },
);
