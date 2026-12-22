"use client";

import "@scalar/api-reference-react/style.css";
import { useTheme } from "next-themes";
import dynamic from "next/dynamic";
import blogDocument from "../public/openapi/blog/schema.json";
import busyEventsDocument from "../public/openapi/busy-events/schema.json";
import formsDocument from "../public/openapi/forms/schema.json";
import giftCardStudioDocument from "../public/openapi/gift-card-studio/schema.json";
import waitlistDocument from "../public/openapi/waitlist/schema.json";
import weeklyScheduleDocument from "../public/openapi/weekly-schedule/schema.json";
import { sortApiPaths } from "./sort-api-paths";

const ApiReference = dynamic(
  () =>
    import("@scalar/api-reference-react").then(
      (module) => module.ApiReferenceReact,
    ),
  { ssr: false, loading: () => <p>Loading API reference…</p> },
);

type App =
  | "forms"
  | "blog"
  | "waitlist"
  | "gift-card-studio"
  | "busy-events"
  | "weekly-schedule";

const methods = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
  "trace",
]);

export function AppActionsApiReference({ app }: { app: App }) {
  const document =
    app === "blog"
      ? (blogDocument as unknown as typeof formsDocument)
      : app === "waitlist"
        ? (waitlistDocument as unknown as typeof formsDocument)
        : app === "gift-card-studio"
          ? (giftCardStudioDocument as unknown as typeof formsDocument)
          : app === "busy-events"
            ? (busyEventsDocument as unknown as typeof formsDocument)
            : app === "weekly-schedule"
              ? (weeklyScheduleDocument as unknown as typeof formsDocument)
              : formsDocument;
  const { resolvedTheme } = useTheme();
  const group = document.info.title;
  const paths = Object.fromEntries(
    Object.entries(document.paths).map(([path, operations]) => [
      path,
      Object.fromEntries(
        Object.entries(operations).map(([method, operation]) => [
          method,
          methods.has(method) ? { ...operation, tags: [group] } : operation,
        ]),
      ),
    ]),
  );
  return (
    <ApiReference
      key={resolvedTheme}
      configuration={{
        content: {
          ...document,
          tags: [{ name: group }],
          paths: sortApiPaths(paths),
        },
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
        documentDownloadType: "none",
      }}
    />
  );
}
