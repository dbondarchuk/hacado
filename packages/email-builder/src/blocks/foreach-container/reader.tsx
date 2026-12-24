import { evaluate } from "@hacado/utils/expression";
import { Fragment } from "react";
import { ForeachContainerReaderProps } from "./schema";
import { sliceForeachArray } from "./utils";

export const ForeachContainerReader = ({
  props,
  args,
  ...rest
}: ForeachContainerReaderProps) => {
  const children = props?.children ?? [];
  if (!props?.value) return null;

  let array: [] | null;
  try {
    array = evaluate(props?.value, args);
  } catch (e) {
    console.error(e);
    array = null;
  }

  if (!Array.isArray(array)) {
    return <div className="w-full">NOT ARRAY</div>;
  }

  const items = sliceForeachArray(array, props?.skip, props?.take);
  const newCtx = (item: any, index: number) => ({
    ...args,
    _item: item,
    _itemIndex: index + 1,
  });

  return (
    <>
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
    </>
  );
};
