import React, { memo, useMemo } from "react";
import { templateProps } from "../helpers/template-props";
import {
  useBlock,
  useBlocks,
  useEditorArgs,
  useRootBlockType,
} from "./context";

export const templatePropsFromContext = (props: any) => {
  const args = useEditorArgs();
  return templateProps(props, args);
};

export const CoreEditorBlock: React.FC<{
  blockId: string;
  additionalProps?: Record<string, any>;
  index: number;
  parentBlockId: string;
  parentProperty: string;
}> = memo(
  ({ blockId, additionalProps, index, parentBlockId, parentProperty }) => {
    const blocks = useBlocks();
    const rootBlockType = useRootBlockType();
    const block = useBlock(blockId)!;
    const args = useEditorArgs();

    const Component = useMemo(
      () => blocks[block.type]?.Editor,
      [blocks, block.type],
    );

    // Resolve Mustache (e.g. {{colors.primary}}) for canvas display. Editable
    // copy still reads raw values from currentBlock.data in block editors.
    const data = useMemo(
      () => templateProps(block.data, args),
      [block.data, args],
    );

    if (rootBlockType === block.type) return <Component {...data} />;
    if (!Component) return null;

    return <Component {...data} base={block.base} {...additionalProps} />;
  },
);
