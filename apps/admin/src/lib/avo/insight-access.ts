import { getServicesContainer, getSession } from "@/app/utils";
import { getInsightAccessForUser } from "@hacado/avo-runtime/insight-access";

export async function getInsightAccess() {
  const session = await getSession();
  return getInsightAccessForUser(session.user, await getServicesContainer());
}
