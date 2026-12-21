"use client";

import "@scalar/api-reference-react/style.css";
import { useTheme } from "next-themes";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const ApiReference = dynamic(
  () =>
    import("@scalar/api-reference-react").then(
      (module) => module.ApiReferenceReact,
    ),
  { ssr: false, loading: () => <p>Loading API reference…</p> },
);

export function AppApiReference({ app }: { app: string }) {
  const { resolvedTheme } = useTheme();
  const [content, setContent] = useState<string>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setContent(undefined);
    setError(false);
    fetch(`/openapi/${app}/schema.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Cannot load API reference");
        return response.text();
      })
      .then(setContent)
      .catch((reason) => {
        if (reason.name !== "AbortError") setError(true);
      });
    return () => controller.abort();
  }, [app]);
  if (error) return <p>Could not load the API reference.</p>;
  if (!content) return <p>Loading API reference…</p>;
  return (
    <ApiReference
      key={resolvedTheme}
      configuration={{
        content,
        forceDarkModeState: resolvedTheme === "dark" ? "dark" : "light",
        hideDarkModeToggle: true,
        showSidebar: false,
        showDeveloperTools: "never",
        hideModels: false,
        hideModelNames: false,
        maxVisibleRequestBodyProperties: 0,
        expandAllParameters: true,
        withDefaultFonts: false,
        hideTestRequestButton: true,
        hideClientButton: true,
      }}
    />
  );
}
