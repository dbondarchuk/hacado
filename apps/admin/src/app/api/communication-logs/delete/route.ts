import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { bulkDeleteSchema } from "@hacado/api-sdk/admin/schemas/bulk-delete";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Communication Logs
 * summary: Delete selected communication logs
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/CommunicationLogsDeleteInput"
 * responses:
 *   "200":
 *     description: Logs deleted.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request.
 * x-hacado-components:
 *   CommunicationLogsDeleteInput:
 *     x-zod-schema:
 *       module: "@hacado/api-sdk/admin/schemas/bulk-delete"
 *       export: bulkDeleteSchema
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/communication-logs/delete")("POST");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing deleting selected communication logs API request",
  );

  const body = await request.json();
  const { data, error, success } = bulkDeleteSchema.safeParse(body);

  if (!success) {
    logger.error("Invalid request body", { error });
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  const ids = data.ids;

  logger.debug({ ids }, "Deleting selected communication logs");

  await servicesContainer.communicationLogsService.clearSelectedLogs(ids);

  logger.debug({ ids }, "Selected communication logs deleted successfully");
  return NextResponse.json(okStatus, { status: 200 });
}
