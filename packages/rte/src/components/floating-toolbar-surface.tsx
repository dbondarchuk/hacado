"use client";

import { cn } from "@hacado/ui/cn";
import { Toolbar } from "@hacado/ui/toolbar";
import React, { forwardRef } from "react";

export const FloatingToolbarSurface = forwardRef<
  HTMLDivElement,
  Omit<React.ComponentProps<typeof Toolbar>, "ref"> & { fixed?: boolean }
>(({ children, fixed = false, className, ...props }, ref) => (
  <Toolbar
    ref={ref}
    className={cn(fixed && "w-full min-w-0", className)}
    {...props}
  >
    <div
      className={cn(
        "flex items-center gap-0.5",
        fixed
          ? "w-full min-w-0 border-b border-b-border bg-background/95 p-1 backdrop-blur-sm supports-backdrop-blur:bg-background/60"
          : "rounded-lg border border-border bg-popover p-1 shadow-lg",
      )}
    >
      {children}
    </div>
  </Toolbar>
));

FloatingToolbarSurface.displayName = "FloatingToolbarSurface";
