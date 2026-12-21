"use client";

import "@scalar/api-reference-react/style.css";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import {
  buildApiSectionDocument,
  type ApiSection,
} from "./admin-api-reference-data";

const ApiReference = dynamic(
  () =>
    import("@scalar/api-reference-react").then(
      (module) => module.ApiReferenceReact,
    ),
  { ssr: false, loading: () => <p>Loading API reference…</p> },
);

export function AdminApiReference({ section }: { section: ApiSection }) {
  const { resolvedTheme } = useTheme();

  // Scalar applies its forced color mode when the reference mounts.
  return (
    <ApiReference
      key={resolvedTheme}
      configuration={{
        content: buildApiSectionDocument(section),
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
