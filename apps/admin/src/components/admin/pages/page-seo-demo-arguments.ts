import type {
  IPageSeoArgumentsProvider,
  PageSeoArguments,
} from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";

export async function loadPageSeoDemoArguments(
  services: Pick<IServicesContainer, "connectedAppsService">,
): Promise<PageSeoArguments> {
  const results = await services.connectedAppsService.invokeAppsByScope<
    IPageSeoArgumentsProvider,
    PageSeoArguments | undefined
  >(
    "page-seo-arguments-provider",
    async (app, provider) => {
      if (app.status !== "connected") return undefined;

      return provider.providePageSeoDemoArguments?.(app);
    },
    { ignoreErrors: true },
  );

  return Object.assign({}, ...results.filter(Boolean));
}
