import { getBaseLoggerFactory } from "@hacado/logger";
import { getClientIp } from "@hacado/utils/client-ip";
import { NextFetchEvent, NextRequest } from "next/server";
import { MiddlewareProxy } from "./types";

export const withLogger: MiddlewareProxy = (next) => {
  return async (request: NextRequest, event: NextFetchEvent) => {
    if (/^(\/_next\/static|\/favicon.ico)/.test(request.nextUrl.pathname)) {
      return next(request, event);
    }

    const requestId =
      request.headers.get("x-avo-request-id") ??
      (request.nextUrl.pathname === "/api/avo/inspection-assets"
        ? request.nextUrl.searchParams.get("requestId")
        : null) ??
      "";

    const isAvoChat =
      request.nextUrl.pathname.startsWith("/api/avo/") ||
      request.nextUrl.pathname === "/api/builder-ai/chat" ||
      /^\/api\/apps\/[^/]+\/admin\/ai\/generate$/.test(
        request.nextUrl.pathname,
      ) ||
      request.headers.has("x-avo-request-id");

    const correlationId =
      isAvoChat && /^[a-zA-Z0-9-]{1,100}$/.test(requestId)
        ? requestId
        : crypto.randomUUID();

    let originalSessionId = request.cookies.get("x-session-id");
    const sessionId = originalSessionId?.value || crypto.randomUUID();
    request.headers.set("x-correlation-id", correlationId);
    if (isAvoChat) request.headers.set("x-avo-request-id", correlationId);
    request.headers.append("x-session-id", sessionId);
    request.headers.append("x-request-url", request.url);
    request.headers.append("x-request-method", request.method);

    const { ip, header: ipHeader } = getClientIp(request.headers, {
      trustNormalizedHeader: false,
    });

    if (ip) {
      request.headers.set("x-client-ip", ip);
    }

    const logger = getBaseLoggerFactory({
      correlationId,
      requestId: isAvoChat ? correlationId : undefined,
      url: request.url,
      method: request.method,
    });

    logger.info(
      {
        requestUrl: request.url,
        requestMethod: request.method,
        pathname: request.nextUrl.pathname,
        correlationId,
        ip,
        ipHeader,
      },
      "Incoming request",
    );

    const result = await next(request, event);
    if (!originalSessionId) {
      result.cookies.set("x-session-id", sessionId);
    }

    return result;
  };
};
