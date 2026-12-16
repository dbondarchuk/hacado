import { ReaderChildren } from "@hacado/builder/reader";
import {
  BackgroundVideoLayer,
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import { GridContainerReaderProps } from "./schema";
import { styles } from "./styles";

export const GridContainerReader = ({
  style,
  props,
  block,
  ...rest
}: GridContainerReaderProps) => {
  const children = props?.children ?? [];

  const className = generateClassName();
  const base = block.base;

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div className={cn(className, base?.className)} id={base?.id}>
        <BackgroundVideoLayer style={style} />
        <ReaderChildren children={children} rest={rest} />
      </div>
    </>
  );
};
