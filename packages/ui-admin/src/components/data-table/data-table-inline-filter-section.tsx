"use client";

import { Badge } from "@hacado/ui/badge";
import { cn } from "@hacado/ui/cn";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@hacado/ui/collapsible";
import { ChevronDown } from "lucide-react";
import React from "react";

export function DataTableInlineFilterSection({
  title,
  count,
  children,
  className,
  defaultOpen = false,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
  className?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn("flex flex-col gap-2", className)}
    >
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </span>
        <span className="flex items-center gap-1.5">
          {count && count > 0 ? (
            <Badge variant="secondary" size="xs">
              {count}
            </Badge>
          ) : null}
          <ChevronDown
            className={cn(
              "size-4 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
          />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
