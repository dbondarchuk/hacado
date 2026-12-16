function absoluteCssUrls(css: string, stylesheetUrl: string): string {
  return css.replace(
    /url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi,
    (match, doubleQuoted: string, singleQuoted: string, unquoted: string) => {
      const value = doubleQuoted ?? singleQuoted ?? unquoted;
      if (!value || value.startsWith("#")) return match;

      try {
        return `url(${JSON.stringify(new URL(value, stylesheetUrl).href)})`;
      } catch {
        return match;
      }
    },
  );
}

/** Capture the host's CSS without requiring the sandbox to fetch private-origin stylesheets. */
export async function collectPreviewStyles(
  document: Document,
): Promise<string> {
  const styles: string[] = [];
  for (const element of document.querySelectorAll<
    HTMLStyleElement | HTMLLinkElement
  >('link[rel~="stylesheet"], style')) {
    if (element.disabled) continue;

    if (element.tagName === "LINK") {
      const link = element as HTMLLinkElement;
      const url = new URL(link.href, document.baseURI);
      if (url.origin === document.location.origin) {
        let css: string | undefined;
        try {
          if (link.sheet?.cssRules.length) {
            css = Array.from(link.sheet.cssRules, (rule) => rule.cssText).join(
              "\n",
            );
          }
        } catch {
          // Fetch the stylesheet in the parent context if its CSSOM is unavailable.
        }

        if (css === undefined) {
          const response = await fetch(url.href, {
            credentials: "same-origin",
          });

          if (!response.ok) {
            throw new Error("Unable to load preview stylesheet");
          }

          css = await response.text();
        }

        const style = document.createElement("style");
        if (link.media) style.media = link.media;
        style.textContent = absoluteCssUrls(css, url.href).replace(
          /<\/style/gi,
          "<\\/style",
        );

        styles.push(style.outerHTML);
        continue;
      }

      const copy = link.cloneNode(false) as HTMLLinkElement;
      copy.href = link.href;
      styles.push(copy.outerHTML);
      continue;
    }

    const style = element as HTMLStyleElement;
    let css = style.textContent ?? "";
    try {
      if (style.sheet?.cssRules.length) {
        css = Array.from(style.sheet.cssRules, (rule) => rule.cssText).join(
          "\n",
        );
      }
    } catch {
      // Some browser-managed stylesheets do not expose their rules.
    }

    const copy = style.cloneNode(false) as HTMLStyleElement;
    copy.textContent = css.replace(/<\/style/gi, "<\\/style");
    styles.push(copy.outerHTML);
  }

  for (const sheet of document.adoptedStyleSheets ?? []) {
    try {
      const style = document.createElement("style");
      style.textContent = Array.from(sheet.cssRules, (rule) => rule.cssText)
        .join("\n")
        .replace(/<\/style/gi, "<\\/style");

      styles.push(style.outerHTML);
    } catch {
      // Cross-origin stylesheet rules may not be readable.
    }
  }

  return styles.join("");
}
