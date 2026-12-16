import { AutoSkeleton } from "@hacado/ui/auto-skeleton";

export function AvoInsightsSkeleton({
  compact,
  label,
}: {
  compact: boolean;
  label: string;
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true">
      <AutoSkeleton loading>
        <div
          aria-hidden="true"
          className={compact ? "grid gap-3 @4xl:grid-cols-3" : "grid gap-4"}
        >
          {Array.from({ length: compact ? 3 : 4 }, (_, index) => (
            <article
              key={index}
              className="flex min-w-0 flex-col gap-4 rounded-3xl border border-border/80 bg-card p-5 sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span className="rounded-full px-2.5 py-1 text-xs">
                  Category
                </span>
                <span className="text-sm">Active</span>
                <span className="ml-auto">More</span>
              </div>
              <div
                className={
                  compact
                    ? "space-y-3"
                    : "flex items-center justify-between gap-6"
                }
              >
                <h3 className="font-display text-xl font-medium">
                  An opportunity for your business
                </h3>
                <span className="font-display text-2xl">$78.00</span>
              </div>
              <div className="flex flex-wrap justify-between gap-3 border-t border-border/70 pt-4 text-sm">
                <span>Customer and service details</span>
                <span>Appointment date and staff</span>
              </div>
            </article>
          ))}
        </div>
      </AutoSkeleton>
    </div>
  );
}
