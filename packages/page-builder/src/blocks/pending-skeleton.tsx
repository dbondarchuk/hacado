import { cn } from "@hacado/ui/cn";
import { forwardRef } from "react";

type StyleVariants = { value?: unknown }[] | null | undefined;

/** Whether the block styles give the element its own height. */
export const hasOwnHeight = (style?: Record<string, StyleVariants> | null) =>
  !!style?.height?.length || !!style?.aspectRatio?.length;

/**
 * Placeholder for a block bound to data that is still loading. Keeps the
 * block's own className so its size, radius and spacing styles still apply.
 * Uses the same shimmer as `@hacado/ui/skeleton`.
 */
export const PendingSkeleton = forwardRef<
  HTMLDivElement,
  {
    className?: string;
    id?: string;
    inline?: boolean;
    onClick?: (e: React.MouseEvent) => void;
  }
>(({ className, id, inline, onClick }, ref) => {
  const Element = inline ? "span" : "div";

  return (
    <Element
      ref={ref as never}
      id={id}
      onClick={onClick}
      aria-hidden
      className={cn(
        "relative overflow-hidden bg-muted",
        inline && "inline-block h-[1em] w-[10ch] rounded-sm align-middle",
        className,
      )}
    >
      <span
        style={
          {
            "--shimmer-color": "hsl(from hsl(var(--muted)) h s calc(l + 20))",
          } as React.CSSProperties
        }
        className="animate-shimmer absolute inset-0 bg-[linear-gradient(90deg,transparent,var(--shimmer-color),transparent)]"
      />
    </Element>
  );
});

PendingSkeleton.displayName = "PendingSkeleton";
