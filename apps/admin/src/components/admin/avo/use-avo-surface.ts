"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAvo } from "./context";
import type { AvoSurfaceAdapter } from "./types";

export function useAvoSurface(
  adapter: AvoSurfaceAdapter,
  deps: React.DependencyList = [],
) {
  const pathname = usePathname() ?? "/dashboard";
  const { registerSurfaceAdapter } = useAvo();
  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;

  useEffect(() => {
    const registered: AvoSurfaceAdapter = {
      surface: adapter.surface,
      getContext: () => {
        const context = adapterRef.current.getContext();

        return {
          ...context,
          route: context.route || pathname,
        };
      },
      ...(adapter.fillForm
        ? {
            fillForm: (
              proposal: Parameters<
                NonNullable<AvoSurfaceAdapter["fillForm"]>
              >[0],
            ) => {
              const fill = adapterRef.current.fillForm;
              if (!fill) throw new Error("Form is unavailable");

              return fill(proposal);
            },
          }
        : {}),
      ...(adapter.browserAction
        ? {
            browserAction: (action: Record<string, unknown>, apply: boolean) =>
              adapterRef.current.browserAction!(action, apply),
          }
        : {}),
      // Only expose attach APIs when the host surface supports them (builders).
      // Form surfaces use context.summary instead - do not fake getAttachable.
      ...(typeof adapter.getAttachable === "function"
        ? {
            getAttachable: () => adapterRef.current.getAttachable?.() ?? null,
          }
        : {}),
      ...(typeof adapter.focusAttachment === "function"
        ? {
            focusAttachment: (
              attachment: Parameters<
                NonNullable<AvoSurfaceAdapter["focusAttachment"]>
              >[0],
            ) => adapterRef.current.focusAttachment?.(attachment),
          }
        : {}),
      // Always wrap when the adapter declares runTurn so late runtime
      // registration (e.g. builder store) is visible via adapterRef.
      ...(adapter.runTurn
        ? {
            runTurn: (
              input: Parameters<NonNullable<AvoSurfaceAdapter["runTurn"]>>[0],
            ) => {
              const turn = adapterRef.current.runTurn;

              if (!turn) {
                return Promise.resolve({
                  status: "error" as const,
                  message: "Surface turn handler unavailable",
                });
              }

              return turn(input);
            },
          }
        : {}),
    };

    return registerSurfaceAdapter(registered);
  }, [pathname, registerSurfaceAdapter, adapter.surface, ...deps]);
}
