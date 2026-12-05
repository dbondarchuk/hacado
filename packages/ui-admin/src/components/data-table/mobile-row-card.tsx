import { cn } from "@hacado/ui/cn";
import { Link } from "@hacado/ui/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export function MobileRowCardChevronLink({
  href,
  label,
}: {
  href: string;
  label?: string;
}) {
  return (
    <Link
      href={href}
      button
      variant="ghost"
      size="icon"
      className="size-8 shrink-0 text-muted-foreground"
      aria-label={label}
    >
      <ChevronRight className="size-4" />
    </Link>
  );
}

export function MobileRowCardDetail({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <div className="flex min-w-0 flex-1 justify-end overflow-hidden font-medium text-foreground">
        <span className="min-w-0 truncate">{children}</span>
      </div>
    </div>
  );
}

export function MobileRowCard({
  select,
  title,
  status,
  href,
  children,
  footer,
  className,
}: {
  select?: ReactNode;
  title: ReactNode;
  status?: ReactNode;
  /** When set, only the title in the header is linked — not the whole card. */
  href?: string;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const titleContent = href ? (
    <Link
      href={href}
      variant="underline"
      className="min-w-0 flex-1 truncate text-sm font-medium leading-snug"
    >
      {title}
    </Link>
  ) : (
    <div className="min-w-0 flex-1 truncate text-sm font-medium leading-snug">
      {title}
    </div>
  );

  return (
    <div
      className={cn(
        // No h-full: inside a height-constrained flex column, percentage height +
        // overflow-hidden lets flex shrink cards below content and creates an
        // inner scrollbar. Size to content instead.
        "flex min-w-0 w-full flex-col rounded-xl border bg-background",
        className,
      )}
    >
      <div className="flex min-w-0 shrink-0 items-center gap-3 border-b px-4 py-3">
        {select ? (
          <div className="flex shrink-0 items-center self-center">{select}</div>
        ) : null}
        {titleContent}
        {status ? (
          <div className="flex min-w-0 shrink-0 flex-col items-end gap-1">
            {status}
          </div>
        ) : null}
      </div>
      {children ? (
        <div className="flex min-w-0 flex-col gap-1.5 px-4 py-3 text-sm text-muted-foreground">
          {children}
        </div>
      ) : null}
      {footer ? (
        <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 border-t px-4 py-3">
          {footer}
        </div>
      ) : null}
    </div>
  );
}
