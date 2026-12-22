"use client";

import { Toolbar } from "@hacado/ui/toolbar";
import React, { forwardRef } from "react";

export const FloatingToolbarSurface = forwardRef<
  HTMLDivElement,
  Omit<React.ComponentProps<typeof Toolbar>, "ref">
>(({ children, ...props }, ref) => (
  <Toolbar ref={ref} {...props}>
    <div className="flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-lg">
      {children}
    </div>
  </Toolbar>
));

FloatingToolbarSurface.displayName = "FloatingToolbarSurface";
