import { cn } from "@hacado/ui/cn";
import { Inbox } from "lucide-react";
import React from "react";

export type EmptyStateProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Defaults to an inbox icon. Pass `null` to hide the icon. */
  icon?: React.ReactNode | null;
  action?: React.ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  const resolvedIcon =
    icon === null
      ? null
      : (icon ?? <Inbox className="size-7 text-primary" strokeWidth={2.25} />);

  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-16 text-center",
        className,
      )}
    >
      {resolvedIcon ? (
        <div className="mb-5 flex size-14 items-center justify-center rounded-full bg-primary/10">
          {resolvedIcon}
        </div>
      ) : null}
      <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
        {title}
      </h2>
      {description ? (
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? (
        <div className="mt-6 flex w-full justify-center">{action}</div>
      ) : null}
    </div>
  );
}
