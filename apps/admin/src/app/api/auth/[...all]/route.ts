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

export const GET = (request: Request) => withAuthRouteLogging("GET", request);
export const POST = (request: Request) => withAuthRouteLogging("POST", request);
