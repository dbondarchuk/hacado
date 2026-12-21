import { auth } from "@/app/auth";
import { isQuietBetterAuthPath } from "@/lib/auth/auth-request-log";
import { getClientIp } from "@/lib/auth/signup-geo";
import { getLoggerFactory } from "@hacado/logger";
import { toNextJsHandler } from "better-auth/next-js";

const handler = toNextJsHandler(auth);

async function withAuthRouteLogging(
  method: "GET" | "POST",
  request: Request,
): Promise<Response> {
  const logger = getLoggerFactory("AdminAPI/auth")(method);
  const { ip } = getClientIp(request.headers);
  const url = new URL(request.url);
  const path = url.pathname;
  const startedAt = Date.now();
  const fields = {
    ip,
    path,
    method,
    userAgent: request.headers.get("user-agent") || undefined,
  };

  const quiet = isQuietBetterAuthPath(path);

  if (quiet) {
    logger.debug(fields, "Better Auth HTTP request started");
  } else {
    logger.info(fields, "Better Auth HTTP request started");
  }

  try {
    const response = await handler[method](request);

    const finished = {
      ...fields,
      status: response.status,
      durationMs: Date.now() - startedAt,
    };

    if (quiet && response.ok) {
      logger.debug(finished, "Better Auth HTTP request finished");
    } else if (response.ok) {
      logger.info(finished, "Better Auth HTTP request finished");
    } else {
      logger.warn(finished, "Better Auth HTTP request finished");
    }

    return response;
  } catch (error) {
    logger.error(
      {
        err: error,
        ip,
        path,
        method,
        durationMs: Date.now() - startedAt,
      },
      "Better Auth HTTP request crashed",
    );

    throw error;
  }
}

/**
 * @openapi
 * tags:
 *   - Authentication
 * summary: Handle a Better Auth GET request
 * description: Dispatches to Better Auth. The catch-all path selects the authentication operation and can contain multiple segments. Request and response formats and session requirements depend on the selected Better Auth endpoint. API keys cannot be used to authenticate these routes.
 * responses:
 *   default:
 *     description: Response returned by the selected Better Auth endpoint.
 */
export const GET = (request: Request) => withAuthRouteLogging("GET", request);
/**
 * @openapi
 * tags:
 *   - Authentication
 * summary: Handle a Better Auth POST request
 * description: Dispatches to Better Auth. The catch-all path selects the authentication operation and can contain multiple segments. Request and response formats and session requirements depend on the selected Better Auth endpoint. API keys cannot be used to authenticate these routes.
 * responses:
 *   default:
 *     description: Response returned by the selected Better Auth endpoint.
 */
export const POST = (request: Request) => withAuthRouteLogging("POST", request);
