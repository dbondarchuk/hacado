import { getServicesContainer, getSession } from "@/app/utils";

export async function getInsightAccess() {
  const session = await getSession();
  const services = await getServicesContainer();
  return services.avoInsightsService.getAccessForUser(session.user);
}
