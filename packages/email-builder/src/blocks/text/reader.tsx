import { coerceEmailTextValue } from "./coerce-value";
import { EmailRichTextReader } from "./rich-text-reader";
import { TextProps } from "./schema";
import { getStyles } from "./styles";

export const TextReader = ({
  style,
  props,
  args,
}: TextProps & { args?: Record<string, any> }) => {
  const styles = getStyles({ style });
  const value = coerceEmailTextValue(props?.value);

  return (
    <div style={styles}>
      <EmailRichTextReader value={value} colors={args?.colors} />
    </div>
  );
};
