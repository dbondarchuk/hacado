import { BodyTextReader } from "@hacado/rte-inline/body-reader";
import { coerceEmailTextValue } from "./coerce-value";
import { TextProps } from "./schema";
import { getEmailStyles } from "./styles";

export const TextReader = ({
  style,
  props,
  args,
}: TextProps & { args?: Record<string, any> }) => {
  const styles = getEmailStyles({ style }, args?.colors);
  const value = coerceEmailTextValue(props?.value);

  return (
    <div style={styles}>
      <BodyTextReader appearance="email" value={value} colors={args?.colors} />
    </div>
  );
};
