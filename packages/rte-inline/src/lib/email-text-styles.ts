import type React from "react";
import { headingLevelStyle, monospaceFontFamily } from "./text-format-styles";

/** Shared email typography for the editable surface and generated markup. */
export const emailParagraphStyle: React.CSSProperties = {
  marginTop: 0,
  marginRight: 0,
  marginBottom: "1em",
};

export const emailQuoteStyle: React.CSSProperties = {
  borderLeft: "4px solid #d1d5db",
  paddingLeft: "16px",
  fontStyle: "italic",
  marginTop: 0,
  marginRight: 0,
  marginBottom: 0,
};

export const emailListStyle: React.CSSProperties = {
  paddingLeft: "24px",
  marginTop: 0,
  marginRight: 0,
  marginBottom: 0,
};

export const emailInlineCodeStyle: React.CSSProperties = {
  fontFamily: "monospace",
  backgroundColor: "#f3f4f6",
  padding: "2px 4px",
  whiteSpace: "pre-wrap",
};

export function emailHeadingStyle(level: number): React.CSSProperties {
  return {
    ...headingLevelStyle(level),
    marginTop: 0,
    marginRight: 0,
    marginBottom: 0,
  };
}

/** Apply the same defaults to blocks created by browser editing commands. */
export function applyEmailTextStyles(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("p").forEach((element) => {
    Object.assign(element.style, emailParagraphStyle);
  });

  root.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6").forEach((element) => {
    element.style.marginTop = "0";
    element.style.marginRight = "0";
    element.style.marginBottom = "0";
    if (!element.style.marginLeft) element.style.marginLeft = "0";
  });

  root.querySelectorAll<HTMLElement>("ul,ol").forEach((element) => {
    Object.assign(element.style, emailListStyle);
    if (!element.style.marginLeft) element.style.marginLeft = "0";
  });

  root.querySelectorAll<HTMLElement>("blockquote").forEach((element) => {
    Object.assign(element.style, emailQuoteStyle);
    if (!element.style.marginLeft) element.style.marginLeft = "0";
  });

  root
    .querySelectorAll<HTMLElement>("code[data-rte-inline-code]")
    .forEach((element) => {
      const family = element.style.fontFamily;
      let hasExplicitFamily = false;
      for (
        let parent = element.parentElement;
        parent && parent !== root;
        parent = parent.parentElement
      ) {
        if (parent.style.fontFamily) {
          hasExplicitFamily = true;
          break;
        }
      }

      Object.assign(element.style, emailInlineCodeStyle);
      if (
        family &&
        (hasExplicitFamily ||
          family.replace(/\s/g, "") !== monospaceFontFamily.replace(/\s/g, ""))
      ) {
        element.style.fontFamily = family;
      }

      element.style.removeProperty("border-radius");
      element.style.removeProperty("font-size");
      element.style.removeProperty("line-height");
    });
}
