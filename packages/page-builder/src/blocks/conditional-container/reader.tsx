import { evaluate } from "@hacado/builder/helpers";
import { ReaderChildren } from "@hacado/builder/reader";
import { ConditionalContainerReaderProps } from "./schema";

export const ConditionalContainerReader = ({
  props,
  ...rest
}: ConditionalContainerReaderProps) => {
  const thenChildren = props?.then?.children ?? [];
  const otherwiseChildren = props?.otherwise?.children ?? [];
  if (!props?.condition) return <></>;

  let result: boolean;
  try {
    result = !!evaluate(props?.condition, rest.args);
  } catch {
    result = false;
  }

  return (
    <>
      <ReaderChildren
        children={result ? thenChildren : otherwiseChildren}
        rest={rest}
      />
    </>
  );
};
