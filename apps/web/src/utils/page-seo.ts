import { getServicesContainer } from "@/utils/utils";
import type {
  IPageSeoArgumentsProvider,
  PageSeoArguments,
} from "@hacado/types/apps";
import type { Page } from "@hacado/types/pages";
export * from "./page-seo-fields";

export async function collectPageSeoArgs(
  page: Page,
  routeParams: Record<string, string>,
): Promise<PageSeoArguments> {
  const seoArgs: PageSeoArguments = { ...routeParams };

  if (Object.keys(routeParams).length === 0) {
    return seoArgs;
  }

  const servicesContainer = await getServicesContainer();
  const appArgs =
    await servicesContainer.connectedAppsService.invokeAppsByScope<
      IPageSeoArgumentsProvider,
      PageSeoArguments | undefined
    >(
      "page-seo-arguments-provider",
      async (appData, service) => {
        if (typeof service.providePageSeoArguments !== "function") {
          return undefined;
        }

        return service.providePageSeoArguments(appData, page, routeParams);
      },
      { ignoreErrors: true },
    );

  for (const part of appArgs) {
    if (part && typeof part === "object") {
      Object.assign(seoArgs, part);
    }
  }

  return seoArgs;
}
