"use client";

import type { ReactNode } from "react";
import { AvoProvider } from "./context";
import { AvoSidebar } from "./sidebar";

export function AvoShell({ children }: { children: ReactNode }) {
  return (
    <AvoProvider>
      <div className="relative flex min-h-0 min-w-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
        <AvoSidebar />
      </div>
    </AvoProvider>
  );
}
