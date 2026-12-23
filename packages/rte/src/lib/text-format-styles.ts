import type React from "react";

export const monospaceFontFamily = "ui-monospace, monospace";

export function normalizeFontFamily(value: string): string {
  const normalized = value
    .replace(/["']/g, "")
    .replace(/\s*,\s*/g, ",")
    .toLowerCase();

  return normalized === "nimbus mono ps,courier new,cutive mono,monospace"
    ? "ui-monospace,monospace"
    : normalized;
}

export const inlineCodeStyle: React.CSSProperties = {
  borderRadius: "0.375rem",
  backgroundColor: "hsl(var(--muted))",
  padding: "0.2em 0.3em",
  fontFamily: monospaceFontFamily,
  fontSize: "0.875rem",
  lineHeight: "1.25",
  whiteSpace: "pre-wrap",
};

export const headingStyle: React.CSSProperties = {
  fontWeight: 600,
  lineHeight: "1.25",
};

const headingFontSizes = [
  "2.25rem",
  "1.5rem",
  "1.25rem",
  "1.125rem",
  "1.125rem",
  "1rem",
];

export function headingLevelStyle(level: number): React.CSSProperties {
  const index = Math.min(6, Math.max(1, level)) - 1;
  return {
    ...headingStyle,
    fontSize: headingFontSizes[index],
    fontWeight: index === 0 ? 700 : headingStyle.fontWeight,
  };
}

export const quoteStyle: React.CSSProperties = {
  borderLeft: "4px solid hsl(var(--border))",
  paddingLeft: "1rem",
  fontStyle: "italic",
};

export const listStyle: React.CSSProperties = { paddingLeft: "1.5rem" };
