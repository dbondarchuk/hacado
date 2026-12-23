import {
  emailColor,
  emailFontFamily,
  emailStyleValue,
  type EmailColors,
} from "@hacado/rte-inline/email-style";
import { CSSProperties } from "react";
import { getFontFamily, getPadding } from "../../style-inputs/helpers/styles";
import { TextProps } from "./schema";

export const getStyles = ({ style }: TextProps): CSSProperties => ({
  color: style?.color ?? undefined,
  backgroundColor: style?.backgroundColor ?? undefined,
  fontSize: style?.fontSize ?? undefined,
  fontFamily: getFontFamily(style?.fontFamily),
  fontWeight: style?.fontWeight ?? undefined,
  textAlign: style?.textAlign ?? undefined,
  padding: getPadding(style?.padding),
});

/** Resolve browser-only styling for email previews and serialized output. */
export const getEmailStyles = (
  props: TextProps,
  colors: EmailColors,
): CSSProperties => {
  const styles = getStyles(props);
  return {
    color: emailColor(styles.color, colors),
    backgroundColor: emailColor(styles.backgroundColor, colors),
    fontSize: emailStyleValue(styles.fontSize),
    fontFamily: emailFontFamily(styles.fontFamily),
    fontWeight: emailStyleValue(styles.fontWeight),
    textAlign: emailStyleValue(styles.textAlign),
    padding: emailStyleValue(styles.padding),
  };
};
