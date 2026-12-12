import { ReaderChildren } from "@hacado/builder/reader";
import { LightboxProvider } from "./context";
import { Lightbox } from "./lightbox";
import { LightboxReaderProps } from "./schema";

export const LightboxReader = ({
  props,
  block,
  ...rest
}: LightboxReaderProps) => {
  const { children, ...restProps } = props;
  return (
    <LightboxProvider>
      <Lightbox {...restProps} />
      <ReaderChildren children={children} rest={rest} />
    </LightboxProvider>
  );
};
