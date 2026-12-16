import { ReaderChildren } from "@hacado/builder/reader";
import {
  BackgroundVideoLayer,
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import { InlineContainerReaderProps } from "./schema";
import { styles } from "./styles";

export const InlineContainerReader = ({
  style,
  props,
  block,
  ...rest
}: InlineContainerReaderProps) => {
  const children = props?.children ?? [];

  const className = generateClassName();
  const base = block.base;
  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <span className={cn(className, base?.className)} id={base?.id}>
        <BackgroundVideoLayer style={style} />
        <ReaderChildren children={children} rest={rest} />
      </span>
    </>
  );
};
