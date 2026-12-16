"use client";

import { renderElementToStaticMarkup } from "@hacado/builder/reader";
import { useI18n } from "@hacado/i18n/client";
import { PageReader } from "@hacado/page-builder/reader";
import { useEffect, useState } from "react";

/** Render as markup, never mount generated page blocks in the admin document. */
export function InsightPagePreview({
  document: content,
  title,
}: {
  document: unknown;
  title: string;
}) {
  const [html, setHtml] = useState("");
  const [failed, setFailed] = useState(false);
  const t = useI18n("admin");
  useEffect(() => {
    let current = true;
    setFailed(false);
    void renderElementToStaticMarkup(<PageReader document={content} isEditor />)
      .then((markup) => {
        if (current)
          setHtml(
            `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;font-family:system-ui,sans-serif}*{box-sizing:border-box}</style></head><body>${markup}</body></html>`,
          );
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
  }, [content]);

  if (failed)
    return (
      <p role="alert" className="text-sm text-muted-foreground">
        {t("avoInsights.previewUnavailable")}
      </p>
    );

  return (
    <iframe
      title={title}
      sandbox=""
      className="h-[28rem] w-full rounded-lg border bg-white"
      srcDoc={html}
    />
  );
}
