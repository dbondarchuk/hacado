import { BaseReaderBlockProps, ReaderChildren } from "@hacado/builder/reader";
import {
  BlockStyle,
  generateClassName,
  ReplaceOriginalColors,
} from "@hacado/page-builder-base/helpers";
import { cn } from "@hacado/ui/cn";
import { AboveHeaderProps } from "./schema";
import { styles } from "./styles";

export const AboveHeaderReader = ({
  props,
  style,
  block,
  ...rest
}: BaseReaderBlockProps<any> & AboveHeaderProps) => {
  const className = generateClassName();

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div
        id={block.base?.id}
        className={cn("w-full", className, block.base?.className)}
      >
        <ReplaceOriginalColors />
        <ReaderChildren children={props.content.children} rest={rest} />
      </div>
    </>
  );
};
