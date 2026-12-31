"use client";

import { useI18n } from "@hacado/i18n/client";
import { EmptyState } from "@hacado/ui-admin/empty-state";
import { Button } from "@hacado/ui/button";
import { Link } from "@hacado/ui/link";
import { Progress } from "@hacado/ui/progress";
import { CheckCircle2, LoaderCircle } from "lucide-react";

export type ImportResult = { row: number; message: string; success: boolean };

export function CustomerImportRun({
  total,
  results,
  done,
  onStartOver,
}: {
  total: number;
  results: ImportResult[];
  done: boolean;
  onStartOver: () => void;
}) {
  const t = useI18n("admin");
  const imported = results.filter((result) => result.success).length;
  const failed = results.filter((result) => !result.success);
  const current = Math.min(results.length, total);
  const percent = total ? Math.round((current / total) * 100) : 0;

  if (!done) {
    return (
      <EmptyState
        title={t("customerImport.progressTitle")}
        description={t("customerImport.progress", { current, total })}
        icon={<LoaderCircle className="size-7 animate-spin text-primary" />}
        action={
          <div className="flex w-full max-w-md flex-col gap-2">
            <Progress
              value={percent}
              aria-label={t("customerImport.progress", { current, total })}
            />
            <p className="text-sm tabular-nums text-muted-foreground">
              {t("customerImport.progressPercent", { percent })}
            </p>
          </div>
        }
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 pb-4">
      <EmptyState
        title={t("customerImport.doneTitle")}
        description={t("customerImport.doneDescription", {
          imported,
          failed: failed.length,
        })}
        icon={<CheckCircle2 className="size-7 text-primary" />}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" onClick={onStartOver}>
              {t("customerImport.startOver")}
            </Button>
            <Link button href="/dashboard/customers">
              {t("customerImport.viewCustomers")}
            </Link>
          </div>
        }
      />
      {failed.length > 0 && (
        <ul className="mx-auto w-full max-w-lg space-y-2 text-sm">
          {failed.map((result) => (
            <li
              key={result.row}
              className="rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-destructive"
            >
              {t("customerImport.rowError", {
                row: result.row,
                message: result.message,
              })}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
