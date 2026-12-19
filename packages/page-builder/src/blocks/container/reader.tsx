import { ReaderChildren } from "@hacado/builder/reader";
import {
  BackgroundVideoLayer,
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import { ContainerReaderProps } from "./schema";
import { styles } from "./styles";

export const ContainerReader = ({
  style,
  props,
  block,
  ...rest
}: ContainerReaderProps) => {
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
