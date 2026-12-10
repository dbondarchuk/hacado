import { evaluate } from "@hacado/builder/helpers";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import { Fragment } from "react";
import { ForeachContainerReaderProps, styles } from "./schema";
import { foreachItemArgs, sliceForeachArray } from "./utils";

export const ForeachContainerReader = ({
  props,
  style,
  block,
  args,
  ...rest
}: ForeachContainerReaderProps) => {
  const children = props?.children ?? [];
  if (!props?.value) return null;

  let array: [] | null;
  try {
    array = evaluate(props?.value, args);
  } catch {
    array = null;
  }

  if (!Array.isArray(array)) {
    return <div className="w-full">NOT ARRAY</div>;
  }

  const items = sliceForeachArray(array, props?.skip, props?.take);

  const newCtx = (item: any, index: number) =>
    foreachItemArgs(args, props?.itemName ?? "_item", item, index);

  const className = generateClassName();
  const base = block.base;

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div className={cn(className, base?.className)} id={base?.id}>
        {items.map((item, index) => (
          <Fragment key={index}>
            {children.map((child) => (
              <rest.ReaderBlock
                key={child.id}
                {...rest}
                block={child}
                args={newCtx(item, index)}
              />
            ))}
          </Fragment>
        ))}
      </div>
    </>
  );
};
