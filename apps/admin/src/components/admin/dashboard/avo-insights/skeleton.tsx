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
          className={
            compact
              ? "grid gap-3 @4xl:grid-cols-3"
              : "grid gap-4 @4xl:grid-cols-2"
          }
        >
          {Array.from({ length: compact ? 3 : 4 }, (_, index) => (
            <article
              key={index}
              className="flex min-w-0 flex-col rounded-2xl border border-border/70 bg-card p-5 sm:p-6"
            >
              <span className="mb-3 w-fit rounded-full px-2 py-0.5 text-xs">
                Category
              </span>
              <h3 className="font-display text-lg font-medium">
                An opportunity for your business
              </h3>
              <dl className="my-4 grid grid-cols-2 gap-2 text-sm">
                {Array.from({ length: 4 }, (_, fact) => (
                  <div key={fact}>
                    <dt className="text-xs">Detail label</dt>
                    <dd>Insight information</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto flex gap-2">
                <span className="rounded-md px-3 py-1 text-sm">Review</span>
                <span className="rounded-md px-3 py-1 text-sm">
                  Tomorrow morning
                </span>
              </div>
            </article>
          ))}
        </div>
      </AutoSkeleton>
    </div>
  );
}
