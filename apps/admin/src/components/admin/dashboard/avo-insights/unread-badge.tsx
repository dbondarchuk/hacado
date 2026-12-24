import { getInsightAccess } from "@/lib/avo/insight-access";
import { AvoInsightsLiveUnreadBadge } from "./unread-badge-client";

export async function AvoInsightsUnreadBadge() {
  const { service, access } = await getInsightAccess();
  const count = (await service.list(access, { limit: 1 })).unread;

  return <AvoInsightsLiveUnreadBadge initialCount={count} />;
}
