import {
  PageThemeProvider,
  ReaderProvider,
} from "@hacado/page-builder-base/context";
import { buildGoogleFontsUrl } from "@hacado/utils/fonts";
import type { ReactNode } from "react";
import {
  pageChromeTemplateStyling,
  templateStylingVariables,
} from "./template-styling";

/** Applies a page's chosen theme to its chrome without changing the site theme. */
export function PageTemplateScope({
  document,
  children,
  alwaysWrap = false,
}: {
  document: unknown;
  children: ReactNode;
  alwaysWrap?: boolean;
}) {
  const styling = pageChromeTemplateStyling(document);
  if (!styling && !alwaysWrap) {
    return <ReaderProvider>{children}</ReaderProvider>;
  }

  const variables = templateStylingVariables(styling);
  return (
    <ReaderProvider>
      <PageThemeProvider variables={styling ? variables : undefined}>
        <div style={variables}>
          {styling?.fonts && (
            <link
              rel="stylesheet"
              href={buildGoogleFontsUrl(...Object.values(styling.fonts))}
            />
          )}
          {children}
        </div>
      </PageThemeProvider>
    </ReaderProvider>
  );
}
