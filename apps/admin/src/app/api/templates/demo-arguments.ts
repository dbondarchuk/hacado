import { getServicesContainer, getWebsiteUrl } from "@/app/utils";
import { replaceUndefinedWithNull } from "@hacado/ai-builder-core";
import { getLoggerFactory } from "@hacado/logger";
import { DemoArguments, IDemoArgumentsProvider } from "@hacado/types/apps";
import { withDemoTemplateLinkArgs } from "@hacado/utils/demo-template-links";
import { demoAppointment, demoOtp } from "@hacado/utils/fixtures";
import { getArguments } from "@hacado/utils/get-arguments";
import { getAdminUrl } from "@hacado/utils/website";

export async function buildDemoTemplateArguments(options?: {
  includeAppointment?: boolean;
}): Promise<Record<string, unknown>> {
  const logger = getLoggerFactory("ADMIN")("buildDemoTemplateArguments");

  logger.debug("Building demo template arguments. Getting config...");
  const servicesContainer = await getServicesContainer();
  const config = await servicesContainer.configurationService.getConfigurations(
    "booking",
    "general",
    "brand",
    "social",
    "styling",
  );

  const adminUrl = getAdminUrl();
  const websiteUrl = await getWebsiteUrl();
  const includeAppointment = options?.includeAppointment !== false;

  logger.debug("Getting demo arguments from connected apps");
  const demoEmailArgumentsArray =
    await servicesContainer.connectedAppsService.invokeAppsByScope<
      IDemoArgumentsProvider,
      DemoArguments
    >("demo-arguments-provider", async (app, service) => {
      return (await service.getDemoArguments?.(app)) ?? {};
    });

  const demoEmailArguments = demoEmailArgumentsArray
    .filter((val) => !!val)
    .reduce((acc, curr) => {
      return { ...acc, ...curr };
    }, {});

  logger.debug("Building arguments via getArguments");

  const args = replaceUndefinedWithNull(
    withDemoTemplateLinkArgs(
      getArguments({
        appointment: includeAppointment ? demoAppointment : undefined,
        config,
        customer: demoAppointment.customer,
        locale: config.brand.language,
        additionalProperties: { otp: demoOtp, ...demoEmailArguments },
        adminUrl,
        websiteUrl,
      }) as Record<string, unknown>,
      websiteUrl,
    ),
  );

  logger.debug("Demo template arguments built successfully");
  return args;
}
