import { FontFamily } from "../../style/zod";
import { resolveFontFamilyCss } from "./font-family";

export const getFontFamily = (font?: FontFamily | string | null) =>
  resolveFontFamilyCss(font);
