"use client";

import { ToolbarButton } from "@hacado/ui/toolbar";
import { Redo2, Undo2 } from "lucide-react";

import type {
  ToolbarGroupSpec,
  ToolbarPluginContext,
} from "../toolbar-context";

export function createHistoryToolbarGroup(
  context: ToolbarPluginContext,
): ToolbarGroupSpec {
  const { t, command } = context;
  return {
    key: "history",
    items: [
      {
        key: "undo",
        content: (
          <ToolbarButton
            size="sm"
            aria-label={t("rte.toolbar.undo")}
            tooltip={t("rte.toolbar.undo")}
            onClick={() => command("undo")}
          >
            <Undo2 className="size-4" />
          </ToolbarButton>
        ),
      },
      {
        key: "redo",
        content: (
          <ToolbarButton
            size="sm"
            aria-label={t("rte.toolbar.redo")}
            tooltip={t("rte.toolbar.redo")}
            onClick={() => command("redo")}
          >
            <Redo2 className="size-4" />
          </ToolbarButton>
        ),
      },
    ],
  };
}
