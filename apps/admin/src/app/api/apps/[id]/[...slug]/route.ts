import { getServicesContainer } from "@/app/utils";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

const processAppCall = async (
  request: NextRequest,
  { params }: RouteContext<"/api/apps/[id]/[...slug]">,
) => {
  const logger = getLoggerFactory("API/apps-call")("processAppCall");
  const { id, slug } = await params;
  const servicesContainer = await getServicesContainer();

  logger.debug(
    {
      url: request.url,
      method: request.method,
      appId: id,
      slug: slug?.join("/"),
    },
    "Processing app call request",
  );

  if (!id) {
    logger.warn("Missing required appId parameter");
    return NextResponse.json({ error: "AppId is required" }, { status: 400 });
  }

  try {
    const result = await servicesContainer.connectedAppsService.processAppCall(
      id,
      slug,
      request,
    );

    if (result) {
      logger.debug(
        {
          appId: id,
          slug: slug.join("/"),
          status: result.status,
        },
        "Successfully processed app call",
      );
    } else {
      logger.warn(
        { appId: id, slug: slug.join("/") },
        "No app call handler found",
      );
    }

    return (
      result ?? NextResponse.json({ error: "unknown_handler" }, { status: 404 })
    );
  } catch (error: any) {
    logger.error(
      {
        appId: id,
        slug: slug.join("/"),
        error: error?.message || error?.toString(),
      },
      "Error processing app call",
    );

    throw error;
  }
};

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app GET request
 * description: Forwards the full request to the installed app identified by id and the catch-all path. The app determines the supported paths, request and response formats, and any additional access checks. The slug may contain multiple path segments.
 * responses:
 *   "400":
 *     description: Missing app identifier.
 *   "404":
 *     description: No matching app handler was found.
 *   default:
 *     description: Response returned by the app handler; status and content depend on the app.
 */
export const GET = processAppCall;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app POST request
 * description: Forwards the full request to the installed app identified by id and the catch-all path. The app determines the supported paths, request and response formats, and any additional access checks. The slug may contain multiple path segments.
 * responses:
 *   "400":
 *     description: Missing app identifier.
 *   "404":
 *     description: No matching app handler was found.
 *   default:
 *     description: Response returned by the app handler; status and content depend on the app.
 */
export const POST = processAppCall;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app PUT request
 * description: Forwards the full request to the installed app identified by id and the catch-all path. The app determines the supported paths, request and response formats, and any additional access checks. The slug may contain multiple path segments.
 * responses:
 *   "400":
 *     description: Missing app identifier.
 *   "404":
 *     description: No matching app handler was found.
 *   default:
 *     description: Response returned by the app handler; status and content depend on the app.
 */
export const PUT = processAppCall;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app DELETE request
 * description: Forwards the full request to the installed app identified by id and the catch-all path. The app determines the supported paths, request and response formats, and any additional access checks. The slug may contain multiple path segments.
 * responses:
 *   "400":
 *     description: Missing app identifier.
 *   "404":
 *     description: No matching app handler was found.
 *   default:
 *     description: Response returned by the app handler; status and content depend on the app.
 */
export const DELETE = processAppCall;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app OPTIONS request
 * description: Forwards the full request to the installed app identified by id and the catch-all path. The app determines the supported paths, request and response formats, and any additional access checks. The slug may contain multiple path segments.
 * responses:
 *   "400":
 *     description: Missing app identifier.
 *   "404":
 *     description: No matching app handler was found.
 *   default:
 *     description: Response returned by the app handler; status and content depend on the app.
 */
export const OPTIONS = processAppCall;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app PATCH request
 * description: Forwards the full request to the installed app identified by id and the catch-all path. The app determines the supported paths, request and response formats, and any additional access checks. The slug may contain multiple path segments.
 * responses:
 *   "400":
 *     description: Missing app identifier.
 *   "404":
 *     description: No matching app handler was found.
 *   default:
 *     description: Response returned by the app handler; status and content depend on the app.
 */
export const PATCH = processAppCall;
