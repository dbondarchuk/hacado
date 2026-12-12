import { Fragment } from "react";
import { getRepeatableItems, repeatableItemArgs } from "../helpers/repeatable";
import { BaseReaderBlockProps, TReaderBlock } from "./core";

export type ReaderChildrenRest = Omit<BaseReaderBlockProps, "block"> & {
  [x: string]: any;
};

export type ReaderChildrenProps = {
  children?: TReaderBlock[] | null;
  rest: ReaderChildrenRest;
  childWrapper?: (props: {
    children: React.ReactNode;
    index: number;
    block: TReaderBlock;
  }) => React.ReactNode;
};

/**
 * Renders child blocks. Repeatable children expand into one instance per array item.
 * `childWrapper` wraps each expanded instance (e.g. a Carousel slide).
 */
export const ReaderChildren = ({
  children,
  rest,
  childWrapper,
}: ReaderChildrenProps) => {
  const list = children ?? [];

  return (
    <>
      {list.flatMap((child) => {
        if (!child?.id) return [];

        const items = getRepeatableItems(child, rest.args);
        const instances =
          items === null
            ? [{ args: rest.args, key: child.id, index: 0 }]
            : items.map((item, index) => ({
                args: repeatableItemArgs(
                  rest.args,
                  child.repeatable!.itemName,
                  item,
                  index,
                ),
                key: `${child.id}:${index}`,
                index,
              }));

        return instances.map((instance) => {
          const node = (
            <rest.ReaderBlock
              key={instance.key}
              {...rest}
              block={child}
              args={instance.args}
            />
          );

          if (!childWrapper) return node;

          return (
            <Fragment key={instance.key}>
              {childWrapper({
                children: node,
                index: instance.index,
                block: child,
              })}
            </Fragment>
          );
        });
      })}
    </>
  );
};
