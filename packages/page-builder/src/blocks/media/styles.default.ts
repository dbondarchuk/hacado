import type { DefaultCSSProperties } from "@hacado/page-builder-base/style";
import type { MediaProps } from "./schema";
import type { MediaStylesSchema } from "./styles";

export const getDefaults = (
  _props: MediaProps,
  _isEditor?: boolean,
): DefaultCSSProperties<MediaStylesSchema> => ({
  display: "inline-block",
  textDecoration: "none",
  objectFit: "cover",
  objectPosition: { x: 50, y: 50 },
  verticalAlign: "middle",
  maxWidth: {
    value: 100,
    unit: "%",
  },
});
