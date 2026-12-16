import { getInsightAccess } from "@/lib/avo/insight-access";
import { Badge } from "@hacado/ui/badge";

export async function AvoInsightsUnreadBadge() {
  const { service, access } = await getInsightAccess();
  const count = (await service.list(access)).filter(
    (item) => item.unread,
  ).length;

  return count ? (
    <Badge variant="secondary" className="ml-1">
      {count > 99 ? "99+" : count}
    </Badge>
  ) : null;
}
