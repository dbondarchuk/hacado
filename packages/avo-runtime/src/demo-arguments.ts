import { replaceUndefinedWithNull } from "@hacado/ai-builder-core";
import { getLoggerFactory } from "@hacado/logger";
import { DemoArguments, IDemoArgumentsProvider } from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import { demoAppointment, demoOtp } from "@hacado/utils/fixtures";
import { getTemplateArguments } from "@hacado/utils/template-arguments";
import { getAdminUrl, getWebsiteUrl } from "@hacado/utils/website";

export async function buildDemoTemplateArguments(
  servicesContainer: IServicesContainer,
  options?: {
    includeAppointment?: boolean;
  },
): Promise<Record<string, unknown>> {
  const logger = getLoggerFactory("ADMIN")("buildDemoTemplateArguments");

  logger.debug("Building demo template arguments. Getting config...");
  const config = await servicesContainer.configurationService.getConfigurations(
    "booking",
    "general",
    "brand",
    "social",
    "styling",
  );

  const adminUrl = getAdminUrl();
  const org = await servicesContainer.organizationService.getOrganization();
  if (!org) throw new Error("Organization not found");

  const websiteUrl = getWebsiteUrl(org);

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
    (await getTemplateArguments(
      servicesContainer,
      {
        appointment: includeAppointment ? demoAppointment : undefined,
        config,
        customer: demoAppointment.customer,
        locale: config.brand.language,
        additionalProperties: {
          otp: demoOtp,
          ...Object.fromEntries(
            Object.entries(demoEmailArguments).filter(
              ([key]) => key !== "bookingLink" && key !== "manageLink",
            ),
          ),
        },
        adminUrl,
        websiteUrl,
      },
      { mode: "preview" },
    )) as Record<string, unknown>,
  );

  logger.debug("Demo template arguments built successfully");
  return args;
}
