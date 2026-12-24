"use client";

import { avoInsights } from "@hacado/api-sdk/admin/avo-insights";
import { Badge } from "@hacado/ui/badge";
import { useEffect, useState } from "react";

export function AvoInsightsLiveUnreadBadge({
  initialCount,
}: {
  initialCount: number;
}) {
  const [count, setCount] = useState(initialCount);
  useEffect(() => {
    setCount(initialCount);
  }, [initialCount]);

  useEffect(() => {
    let active = true;
    const update = () => {
      void avoInsights
        .list({ limit: "1" })
        .then((feed) => {
          if (active) setCount(feed.unread);
        })
        .catch(() => undefined);
    };

    window.addEventListener("avo-insights-changed", update);
    return () => {
      active = false;
      window.removeEventListener("avo-insights-changed", update);
    };
  }, []);

  return count ? (
    <Badge
      variant="default"
      className="ml-1 shrink-0 -translate-y-1 scale-75 px-1.5 py-0 text-[12px]"
    >
      {count > 9 ? "9+" : count}
    </Badge>
  ) : null;
}
