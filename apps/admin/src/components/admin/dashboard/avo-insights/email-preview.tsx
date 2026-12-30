"use client";

import {
  avoInsights,
  type InsightEmailPreviewResponse,
} from "@hacado/api-sdk/admin/avo-insights";
import { useI18n } from "@hacado/i18n/client";
import { EmailClientPreview } from "@hacado/ui-admin/email-example";
import { Skeleton } from "@hacado/ui/skeleton";
import { useEffect, useState } from "react";

export function InsightEmailPreview({
  preparationId,
  refreshKey,
}: {
  preparationId: string;
  refreshKey?: string;
}) {
  const t = useI18n("admin");
  const [preview, setPreview] = useState<InsightEmailPreviewResponse>();

  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void avoInsights
      .previewEmail(preparationId)
      .then((result) => {
        if (active) {
          setPreview(result);
          setFailed(false);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [preparationId, refreshKey]);

  if (failed) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t("avoInsights.previewUnavailable")}
      </p>
    );
  }

  if (!preview) return <Skeleton className="h-96 w-full" />;

  return <EmailClientPreview {...preview} />;
}
