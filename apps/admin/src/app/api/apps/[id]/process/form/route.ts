import { getServicesContainer, getSession } from "@/app/utils";
import { assertCanAccessConnectedApp } from "@/lib/auth/app-access";
import { withCatalogTarget } from "@hacado/app-store/utils";
import { getLoggerFactory } from "@hacado/logger";
import { ConnectedAppRequestError } from "@hacado/types/apps";
import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Process an installed app form
 * description: Checks app access and forwards form data to the installed app. The fields, result, and additional validation depend on the app.
 * requestBody:
 *   required: true
 *   content:
 *     multipart/form-data:
 *       schema:
 *         type: object
 *         additionalProperties: true
 * responses:
 *   "200":
 *     description: App-specific result.
 *     content:
 *       application/json:
 *         schema: {}
 *   "500":
 *     description: App operation failed.
 *   default:
 *     description: App-specific error.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/[id]/process/form">,
) {
  const logger = getLoggerFactory("AdminAPI/apps/[id]/process/form")("POST");
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  const formData = await request.formData();

  logger.debug(
    {
      appId: id,
      hasData: !!formData,
    },
    "Processing app form request",
  );

  try {
    const session = await getSession();
    const app = await assertCanAccessConnectedApp(id, session.user);
    if (
      withCatalogTarget(app).target === "company" &&
      !hasPermission(session.user, "app", "useCompany")
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden", code: "forbidden" },
        { status: 403 },
      );
    }

    const result =
      await servicesContainer.connectedAppsService.processFormRequest(
        id,
        formData,
        request,
        session.user,
      );

    logger.debug(
      {
        appId: id,
        hasData: !!formData,
      },
      "App form request processed",
    );

    return NextResponse.json(result ?? null);
  } catch (error: any) {
    if (error?.status === 403) {
      return NextResponse.json(
        { success: false, error: "Forbidden", code: "forbidden" },
        { status: 403 },
      );
    }

    logger.error(
      {
        appId: id,
        hasData: !!formData,
        error: error?.message || error?.toString(),
      },
      "Failed to process app form request",
    );

    if (error instanceof ConnectedAppRequestError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          code: error.code,
          data: error.data,
        },
        { status: error.status },
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to process app form request",
        code: "process_app_request_failed",
      },
      { status: 500 },
    );
  }
}
