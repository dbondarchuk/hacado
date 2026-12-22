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

const ApiReference = dynamic(
  () =>
    import("@scalar/api-reference-react").then(
      (module) => module.ApiReferenceReact,
    ),
  { ssr: false, loading: () => <p>Loading API reference…</p> },
);

export function AppActionsApiReference({
  app,
}: {
  app:
    | "forms"
    | "blog"
    | "waitlist"
    | "gift-card-studio"
    | "busy-events"
    | "weekly-schedule";
}) {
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
  return (
    <>
      {document["x-hacado-actions"].map((action) => {
        const routed = action as typeof action & {
          route: string;
          httpMethod: string;
        };
        const path = `/api/apps/{id}/admin/${routed.route}`;
        const method = routed.httpMethod;
        const operation = (document.paths as any)[path][method];
        return (
          <section key={action.name} id={action.name}>
            <ApiReference
              key={`${action.name}-${resolvedTheme}`}
              configuration={{
                content: {
                  ...document,
                  info: { ...document.info, title: action.summary },
                  paths: {
                    [path]: {
                      [method]: operation,
                    },
                  },
                },
                forceDarkModeState: resolvedTheme === "dark" ? "dark" : "light",
                hideDarkModeToggle: true,
                showSidebar: false,
                showDeveloperTools: "never",
                hideModels: true,
                hideModelNames: false,
                maxVisibleRequestBodyProperties: 0,
                expandAllParameters: true,
                withDefaultFonts: false,
                hideTestRequestButton: true,
                hideClientButton: true,
                documentDownloadType: "none",
              }}
            />
          </section>
        );
      })}
    </>
  );
}
