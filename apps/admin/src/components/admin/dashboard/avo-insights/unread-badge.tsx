import { getInsightAccess } from "@/lib/avo/insight-access";
import { Badge } from "@hacado/ui/badge";

export async function AvoInsightsUnreadBadge() {
  const { service, access } = await getInsightAccess();
  const count = (await service.list(access, { limit: 1 })).unread;

  return count ? (
    <Badge
      variant="default"
      className="ml-1 shrink-0 -translate-y-1 scale-75 px-1.5 py-0 text-[12px]"
    >
      {count > 9 ? "9+" : count}
    </Badge>
  ) : null;
}
