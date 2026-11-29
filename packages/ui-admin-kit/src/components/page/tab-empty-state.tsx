import { cn } from "@hacado/ui/cn";
import { Check } from "lucide-react";
import React from "react";

export type TabEmptyStateProps = {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
};

export function TabEmptyState({
  title,
  description,
  action,
  className,
}: TabEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-16 text-center",
        className,
      )}
    >
      <div className="mb-5 flex size-14 items-center justify-center rounded-full bg-primary/10">
        <Check className="size-7 text-primary" strokeWidth={2.25} />
      </div>
      <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
        {title}
      </h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        {description}
      </p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
