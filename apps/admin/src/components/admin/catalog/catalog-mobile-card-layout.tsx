import { cn } from "@hacado/ui/cn";
import type { ReactNode } from "react";

export function CatalogMobileCardLayout({
  select,
  title,
  status,
  subtitle,
  details,
  meta,
  actions,
}: {
  select?: ReactNode;
  title: ReactNode;
  status?: ReactNode;
  /** Left side of the row under the title (aligned with status content below the first line). */
  subtitle?: ReactNode;
  details?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  const contentCol = select ? "col-start-2" : "col-start-1";

  return (
    <div className="flex flex-col gap-3 p-4">
      <div
        className={cn(
          "grid gap-x-3 gap-y-1",
          select && status && "grid-cols-[auto_minmax(0,1fr)_auto]",
          select && !status && "grid-cols-[auto_minmax(0,1fr)]",
          !select && status && "grid-cols-[minmax(0,1fr)_auto]",
          !select && !status && "grid-cols-[minmax(0,1fr)]",
        )}
      >
        {select ? (
          <div className="row-start-1 flex items-center self-center">
            {select}
          </div>
        ) : null}
        <div
          className={cn(
            "row-start-1 min-w-0 truncate text-base font-semibold leading-none",
            contentCol,
          )}
        >
          {title}
        </div>
        {status ? (
          <div
            className={cn(
              "row-start-1 col-end-[-1] flex shrink-0 flex-col items-end gap-1 justify-self-end",
              subtitle && "row-span-2 self-start",
            )}
          >
            {status}
          </div>
        ) : null}
        {subtitle ? (
          <div
            className={cn(
              "row-start-2 min-w-0 text-sm text-muted-foreground",
              contentCol,
            )}
          >
            {subtitle}
          </div>
        ) : null}
        {details ? (
          <div
            className={cn(
              "flex min-w-0 flex-col gap-0.5 text-sm text-muted-foreground",
              select ? "col-start-2 col-end-[-1]" : "col-span-full",
            )}
          >
            {details}
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-2 border-t pt-3">
        <div className="min-w-0 flex-1 break-words text-sm text-muted-foreground">
          {meta}
        </div>
        {actions ? (
          <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}
