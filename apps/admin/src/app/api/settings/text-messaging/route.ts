import { getServicesContainer, getSession } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { textMessagingConfigurationSchema } from "@hacado/types/configuration/text-messaging";
import { memberEventSource } from "@hacado/types/events";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Settings
 * summary: Get text messaging access
 * responses:
 *   "200":
 *     description: SMS messaging access and capability flags.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required: [customVerified, canCustomize, platformBusiness, hasTextMessageSenderApp, allowCustomTemplates]
 *           properties:
 *             customVerified: { type: boolean }
 *             canCustomize: { type: boolean }
 *             platformBusiness: { type: boolean }
 *             hasTextMessageSenderApp: { type: boolean }
 *             allowCustomTemplates: { type: boolean }
 *   "401":
 *     description: Authentication required.
 * x-hacado-components:
 *   TextMessagingConfigurationInput:
 *     x-zod-schema:
 *       module: "@hacado/types/configuration/text-messaging"
 *       export: textMessagingConfigurationSchema
 */
export async function GET() {
  const logger = getLoggerFactory("AdminAPI/settings/text-messaging")("GET");
  const session = await getSession();
  if (!session?.user) {
    logger.warn("Unauthorized");
    return NextResponse.json(
      { success: false, code: "unauthorized", error: "Unauthorized" },
      { status: 401 },
    );
  }

  const services = await getServicesContainer();
  const access =
    await services.textMessageConfigurationService.getSmsMessagingAccess();

  return NextResponse.json(access);
}

/**
 * @openapi
 * tags:
 *   - Settings
 * summary: Update text messaging settings
 * description: Requires settings update permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/TextMessagingConfigurationInput"
 * responses:
 *   "200":
 *     description: Saved.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - success
 *           properties:
 *             success:
 *               const: true
 *   "400":
 *     description: Invalid settings.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Settings update permission or required subscription plan is missing.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/settings/text-messaging")("POST");
  const auth = await requirePermission("settings", "update", logger);
  if (!auth.ok) return auth.response;

  const json = await request.json().catch(() => null);
  const config = textMessagingConfigurationSchema.safeParse(json);
  if (!config.success) {
    return NextResponse.json(
      {
        success: false,
        code: "invalid",
        error: "Invalid text messaging details",
      },
      { status: 400 },
    );
  }

  const services = await getServicesContainer();
  await services.configurationService.setConfiguration(
    "textMessaging",
    config.data,
    memberEventSource(auth.user.memberId),
  );

  logger.info(
    { enabled: config.data.enabled },
    "Text messaging settings saved",
  );

  return NextResponse.json({ success: true });
}
