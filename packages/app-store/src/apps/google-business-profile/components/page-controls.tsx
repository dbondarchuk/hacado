"use client";

import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function GoogleBusinessProfilePageControls({
  page,
  hasPrevious,
  hasNext,
  disabled,
  onPrevious,
  onNext,
}: {
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  disabled?: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const t = useI18n("ui");

  if (!hasPrevious && !hasNext) {
    return null;
  }

  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <span className="text-sm text-muted-foreground">
        {t("dataTable.page", { page })}
      </span>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-8"
          disabled={disabled || !hasPrevious}
          onClick={onPrevious}
          aria-label={t("dataTable.goToPreviousPage")}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-8"
          disabled={disabled || !hasNext}
          onClick={onNext}
          aria-label={t("dataTable.goToNextPage")}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
