"use client";

import { avoInsights } from "@hacado/api-sdk/admin/avo-insights";
import { renderElementToStaticMarkup } from "@hacado/builder/reader";
import { useI18n } from "@hacado/i18n/client";
import {
  collectUsedCatalogFonts,
  ReplaceOriginalColors,
} from "@hacado/page-builder-base/reader";
import { PageReader, Styling } from "@hacado/page-builder/reader";
import { useEffect, useState } from "react";
import { collectPreviewStyles } from "./preview-styles";

/** Render as markup, never mount generated page blocks in the admin document. */
export function InsightPagePreview({
  document: content,
  preparationId,
  title,
}: {
  document: unknown;
  preparationId: string;
  title: string;
}) {
  const [html, setHtml] = useState("");
  const [failed, setFailed] = useState(false);
  const t = useI18n("admin");
  useEffect(() => {
    let current = true;
    setFailed(false);
    setHtml("");
    void avoInsights
      .previewPageStyling(preparationId)
      .then(async (styling) => {
        const stylesheets = await collectPreviewStyles(window.document);
        const [theme, markup] = await Promise.all([
          renderElementToStaticMarkup(
            <>
              <Styling
                styling={styling}
                additionalFonts={collectUsedCatalogFonts(content)}
              />
              <style>{`:root {
                --font-primary: var(--font-primary-value);
                --font-secondary: var(--font-secondary-value);
                --font-tertiary: var(--font-tertiary-value);
              }`}</style>
              {styling.css?.map((resource, index) =>
                resource.source === "inline" ? (
                  <style key={index}>{resource.value}</style>
                ) : (
                  <link key={index} rel="stylesheet" href={resource.url} />
                ),
              )}
            </>,
          ),
          renderElementToStaticMarkup(
            <>
              <ReplaceOriginalColors />
              <PageReader document={content} isEditor />
            </>,
          ),
        ]);

        return { stylesheets, theme, markup };
      })
      .then(({ stylesheets, theme, markup }) => {
        if (current) {
          setHtml(
            `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">${stylesheets}${theme}</head><body class="font-primary">${markup}</body></html>`,
          );
        }
      })
      .catch(() => {
        if (current) {
          setHtml("");
          setFailed(true);
        }
      });

    return () => {
      current = false;
    };
  }, [content, preparationId]);

  if (failed) {
    return (
      <p role="alert" className="text-sm text-muted-foreground">
        {t("avoInsights.previewUnavailable")}
      </p>
    );
  }

  return (
    <iframe
      title={title}
      sandbox=""
      className="h-[28rem] w-full rounded-lg border bg-white"
      srcDoc={html}
    />
  );
}
