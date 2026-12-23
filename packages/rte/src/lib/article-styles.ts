import type React from "react";

/** Optional typography profiles shared by the editor and its readers. */
export type RichTextAppearance = "default" | "article" | "email";

export const articleParagraphStyle: React.CSSProperties = {
  marginBlock: "0",
  padding: "0.25rem 0",
};

export function articleHeadingStyle(level: number): React.CSSProperties {
  const index = Math.min(6, Math.max(1, level)) - 1;
  return {
    marginTop: ["1.6em", "1.4em", "1em", "0.75em", "0.75em", "0.75em"][index],
    marginBottom: "0.25rem",
    paddingBottom: ["0.25rem", "1px", "1px", "0", "0", "0"][index],
    letterSpacing: index ? "-0.025em" : undefined,
    lineHeight: index ? "1.5" : "1",
  };
}

export const articleQuoteStyle: React.CSSProperties = {
  marginTop: "0.25rem",
  marginBottom: "0.25rem",
  borderLeftWidth: "2px",
  borderLeftStyle: "solid",
  borderLeftColor: "hsl(var(--border))",
  paddingLeft: "1.5rem",
  fontStyle: "italic",
};

export const articleLinkStyle: React.CSSProperties = {
  color: "hsl(var(--primary))",
  fontWeight: 500,
  textDecoration: "underline",
  textDecorationColor: "hsl(var(--primary))",
  textUnderlineOffset: "4px",
};

export const articleCodeStyle: React.CSSProperties = {
  marginBlock: "0.25rem",
  padding: "2rem 1.5rem",
  paddingTop: "2rem",
  lineHeight: "normal",
  whiteSpace: "pre",
  overflowWrap: "normal",
  overflowX: "auto",
};

/** Style nodes created by browser editing commands without changing their values. */
export function applyArticleStyles(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("p").forEach((element) => {
    Object.assign(element.style, articleParagraphStyle);
  });

  root.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6").forEach((element) => {
    const styles = articleHeadingStyle(Number(element.tagName.slice(1)));
    const isDefaultHeight =
      !element.style.lineHeight ||
      element.dataset.rteDefaultLineHeight === "true";

    const { lineHeight, ...spacing } = styles;
    Object.assign(element.style, spacing);
    if (isDefaultHeight) {
      element.style.lineHeight = String(lineHeight);
      element.dataset.rteDefaultLineHeight = "true";
      element.dataset.rteArticleLineHeight = "true";
    }
  });

  root.querySelectorAll<HTMLElement>("blockquote").forEach((element) => {
    Object.assign(element.style, articleQuoteStyle);
  });

  root.querySelectorAll<HTMLElement>("a[href]").forEach((element) => {
    if (element.closest("figure[data-rte-image]")) return;

    if (!element.dataset.rteDefaultLinkStyle) {
      for (const [key, value] of Object.entries(articleLinkStyle)) {
        const property = key as keyof CSSStyleDeclaration;
        if (!element.style[property]) {
          (element.style as unknown as Record<string, string>)[key] =
            String(value);
        }
      }

      element.dataset.rteDefaultLinkStyle = "true";
    }
  });

  root
    .querySelectorAll<HTMLElement>("[data-rte-table-wrapper]")
    .forEach((element) => {
      element.style.paddingBlock = "1.25rem";
    });

  root
    .querySelectorAll<HTMLElement>("figure[data-rte-image]")
    .forEach((element) => {
      element.style.paddingBlock = "0.625rem";
    });

  root
    .querySelectorAll<HTMLElement>("pre[data-rte-code-block]")
    .forEach((element) => {
      const { lineHeight, ...codeStyle } = articleCodeStyle;
      Object.assign(element.style, codeStyle);
      if (element.dataset.rteDefaultCodeLineHeight === "true") {
        element.style.lineHeight = String(lineHeight);
        element.dataset.rteArticleCodeLineHeight = "true";
      }
    });

  root.querySelectorAll<HTMLElement>("td,th").forEach((element) => {
    element.style.padding = "0.5rem 1rem";
    if (element.tagName === "TH") element.style.fontWeight = "normal";
  });

  root.querySelectorAll<HTMLElement>("hr").forEach((element) => {
    Object.assign(element.style, articleRuleStyle);
  });
}

export const articleRuleStyle: React.CSSProperties = {
  margin: "1.5rem 0",
  height: "0.125rem",
  border: "none",
  borderRadius: "0.125rem",
  backgroundColor: "hsl(var(--muted))",
};
