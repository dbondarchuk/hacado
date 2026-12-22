"use client";

import { Button } from "@hacado/ui/button";
import { ExternalLink } from "lucide-react";

import type { EditableTextController } from "./use-editable-text-controller";

export function LinkAction({ editor }: { editor: EditableTextController }) {
  const { linkAction, linkActionRef, t } = editor;

  if (!linkAction) return null;

  return (
    <div
      ref={linkActionRef}
      className="pointer-events-auto absolute z-[60] -translate-x-1/2 rounded-lg border border-border bg-popover p-1 shadow-lg"
      style={{ top: linkAction.top, left: linkAction.left }}
      onMouseDown={(event) => event.preventDefault()}
    >
      <Button asChild size="xs" variant="ghost">
        <a
          href={linkAction.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
        >
          {t("rte.body.openLink")}
          <ExternalLink />
        </a>
      </Button>
    </div>
  );
}
