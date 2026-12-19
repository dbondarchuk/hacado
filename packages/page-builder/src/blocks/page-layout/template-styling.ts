import {
  stylingConfigurationSchema,
  type StylingConfiguration,
} from "@hacado/types/configuration/styling";
import { getColorsCss } from "@hacado/utils/colors";
import type { CSSProperties } from "react";

/** Only a page that explicitly opted in can theme its header and footer. */
export function pageChromeTemplateStyling(
  document: unknown,
): StylingConfiguration | undefined {
  if (!document || typeof document !== "object") return undefined;

  const root = document as {
    type?: unknown;
    data?: {
      templateStyling?: unknown;
      templateStylingIncludesChrome?: unknown;
    };
  };

  if (
    root.type !== "PageLayout" ||
    root.data?.templateStylingIncludesChrome !== true
  ) {
    return undefined;
  }

  const parsed = stylingConfigurationSchema.safeParse(
    root.data.templateStyling,
  );

  return parsed.success ? parsed.data : undefined;
}

/** Scope template tokens to the page body rather than changing the business theme. */
export function templateStylingVariables(
  styling?: StylingConfiguration,
): CSSProperties {
  if (!styling) return {};

  const vars: Record<string, string> = {};
  for (const declaration of getColorsCss(styling.colors, "value").split(";")) {
    const separator = declaration.indexOf(":");
    if (separator < 0) continue;

    const key = declaration.slice(0, separator).trim();
    const value = declaration.slice(separator + 1).trim();
    if (!key || !value) continue;

    vars[key] = value;
    const token = key.replace(/^--value-/, "").replace(/-color$/, "");
    vars[`--${token}`] = value;
  }

  for (const [role, font] of Object.entries(styling.fonts ?? {})) {
    if (font) vars[`--font-${role}-value`] = JSON.stringify(font);
  }

  return vars as CSSProperties;
}
