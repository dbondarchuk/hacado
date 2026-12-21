import { getActor, getServicesContainer, getSession } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { sessionCanUseFeature } from "@/lib/billing/subscription-plan-access";
import { getLoggerFactory } from "@hacado/logger";
import { getPolarClient } from "@hacado/services/billing";
import {
  ConfigurationKey,
  configurationSchemaMap,
} from "@hacado/types/configuration";
import { BookingConfiguration } from "@hacado/types/configuration/booking";
import type { GeneralConfiguration } from "@hacado/types/configuration/general";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Configuration
 * summary: Get configuration
 * description: Returns the selected configuration area. Settings read permission is required except for defaultApps and textMessaging, which are shared with app setup flows.
 * responses:
 *   "200":
 *     description: Configuration value for the selected area, or an empty object when it is not set.
 *     content:
 *       application/json:
 *         schema:
 *           anyOf:
 *             - anyOf:
 *                 x-hacado-map-refs:
 *                   module: "@hacado/types/configuration"
 *                   export: configurationSchemaMap
 *                   prefix: Configuration_
 *             - type: object
 *               maxProperties: 0
 * x-hacado-schema-maps:
 *   - module: "@hacado/types/configuration"
 *     export: configurationSchemaMap
 *     prefix: Configuration_
 *     unrepresentable: date-or-any
 * x-hacado-path-parameters:
 *   - name: configuration
 *     in: path
 *     required: true
 *     description: Configuration area.
 *     schema:
 *       type: string
 *       enum:
 *         x-hacado-import:
 *           module: "@hacado/types/configuration"
 *           export: configurationSchemaMap
 *           keys: true
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/configuration/[configuration]">,
) {
  const logger = getLoggerFactory("AdminAPI/configuration/[configuration]")(
    "GET",
  );

  const servicesContainer = await getServicesContainer();
  const { configuration: configurationKey } = await params;

  // These areas are also read by app setup flows available to ordinary members.
  if (!["defaultApps", "textMessaging"].includes(configurationKey)) {
    const permission = await requirePermission("settings", "read", logger);
    if (!permission.ok) return permission.response;
  }

  logger.debug(
    {
      configurationKey,
    },
    "Getting configuration",
  );

  const configuration =
    await servicesContainer.configurationService.getConfiguration(
      configurationKey as ConfigurationKey,
    );

  return NextResponse.json(configuration);
}

/**
 * @openapi
 * tags:
 *   - Configuration
 * summary: Update configuration
 * description: Requires settings update permission. The body must match the schema for the selected configuration area. When payments are unavailable on the current plan, booking deposit requirements and tips are disabled. Updating general settings may also synchronize billing customer details.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         anyOf:
 *           x-hacado-map-refs:
 *             module: "@hacado/types/configuration"
 *             export: configurationSchemaMap
 *             prefix: Configuration_
 * responses:
 *   "200":
 *     description: Updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid configuration key or value.
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/configuration/[configuration]">,
) {
  const logger = getLoggerFactory("AdminAPI/configuration/[configuration]")(
    "PUT",
  );

  const permission = await requirePermission("settings", "update", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { configuration: configurationKey } = await params;
  const body = await request.json();

  logger.debug({ body }, "Updating configuration");

  const configurationSchema =
    configurationSchemaMap[configurationKey as ConfigurationKey];

  if (!configurationSchema) {
    logger.warn({ configurationKey }, "Invalid configuration key");
    return NextResponse.json(
      {
        error: "Invalid configuration key",
        success: false,
        code: "invalid_configuration_key",
      },
      { status: 400 },
    );
  }

  const parseResult = configurationSchema.safeParse(body);
  if (!parseResult.success) {
    logger.warn(
      { error: parseResult.error, configurationKey },
      "Invalid configuration",
    );

    return NextResponse.json(
      {
        error: parseResult.error,
        success: false,
        code: "invalid_configuration",
        configurationKey,
      },
      { status: 400 },
    );
  }

  let data = parseResult.data;
  if (
    configurationKey === "booking" &&
    !(await sessionCanUseFeature(await getSession(), "payments"))
  ) {
    data = {
      ...(data as BookingConfiguration),
      payments: { requireDeposit: false, tipsMode: "off" },
    };
  }

  const actor = await getActor();
  await servicesContainer.configurationService.setConfiguration(
    configurationKey as ConfigurationKey,
    data,
    actor,
  );

  if (configurationKey === "general") {
    const organization =
      await servicesContainer.organizationService.getOrganization();

    if (organization && !organization.feesExempt) {
      const general = data as GeneralConfiguration;
      await getPolarClient().syncTeamCustomerFromGeneralSettings({
        organizationId: organization._id,
        name: general.name,
        email: general.email,
      });
    }
  }

  logger.debug({ configurationKey, data }, "Configuration updated");
  return NextResponse.json(okStatus);
}
