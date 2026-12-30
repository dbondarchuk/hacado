import { getServicesContainer, getSession } from "@/app/utils";
import { getInsightAccessForUser } from "@hacado/avo-runtime/insight-access";
import { AvoInsightsService } from "@hacado/services/avo-insights";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { canUseAvoInsights } from "@hacado/utils/permissions";

export async function getInsightAccess() {
  const session = await getSession();
  return getInsightAccessForUser(session.user, await getServicesContainer());
}

export async function avoInsightsUiEnabled(
  user: SessionUser | null | undefined,
  organizationId: string,
  services: IServicesContainer,
) {
  if (!canUseAvoInsights(user)) return false;

  return (await new AvoInsightsService(organizationId, services).settings())
    .enabled;
}
