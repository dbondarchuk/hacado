import { EditorChildren } from "@hacado/builder/blocks";
import { useCurrentBlock } from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import {
  BackgroundVideoLayer,
  BlockStyle,
  useClassName,
} from "@hacado/page-builder-base/helpers";
import { GridContainerProps } from "./schema";
import { styles } from "./styles";

export const GridContainerEditor = ({ style, props }: GridContainerProps) => {
  const currentBlock = useCurrentBlock<GridContainerProps>();
  const overlayProps = useBlockEditor(currentBlock.id);
  const className = useClassName();
  const base = currentBlock.base;
  const blockStyle = currentBlock.data?.style;

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={blockStyle}
      />
      <div className={className} id={base?.id} {...overlayProps}>
        <BackgroundVideoLayer style={blockStyle} />
        <EditorChildren blockId={currentBlock.id} property="props" />
      </div>
    </>
  );
};
