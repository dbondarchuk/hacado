import { auth } from "@/app/auth";
import { ApiKeyRateLimitError } from "@/lib/auth/api-key-rate-limit";
import {
  API_REQUEST_CONTEXT_HEADER,
  createApiRequestContext,
} from "@/lib/auth/api-request-context";
import { resolveRequestSession } from "@/lib/auth/request-session";
import { NextFetchEvent, NextRequest, NextResponse } from "next/server";
import { MiddlewareProxy } from "./types";
import {
  containsAdminApi,
  containsAdminAuthApi,
  containsAdminDashboard,
} from "./utils";

export const withAuth: MiddlewareProxy = (next) => {
  return async (request: NextRequest, event: NextFetchEvent) => {
    const { nextUrl } = request;
    request.headers.delete(API_REQUEST_CONTEXT_HEADER);
    request.headers.delete("x-subscription-status");
    request.headers.delete("x-subscription-plan-tier");
    if (
      request.headers.has("x-api-key") &&
      (!containsAdminApi(nextUrl.pathname) ||
        containsAdminAuthApi(nextUrl.pathname))
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let resolved: Awaited<ReturnType<typeof resolveRequestSession>>;
    try {
      resolved = await resolveRequestSession(request.headers);
    } catch (error) {
      if (error instanceof ApiKeyRateLimitError) {
        return NextResponse.json(
          { error: "Rate limit exceeded", code: "rate_limited" },
          {
            status: 429,
            headers: { "Retry-After": String(error.retryAfterSeconds) },
          },
        );
      }

      throw error;
    }

    const session = resolved?.session;

    if (!session && !containsAdminAuthApi(nextUrl.pathname)) {
      if (containsAdminDashboard(nextUrl.pathname)) {
        const url = `/?callbackUrl=${encodeURIComponent(nextUrl.pathname)}`;
        return NextResponse.redirect(new URL(url, request.url));
      }

      if (containsAdminApi(nextUrl.pathname)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    request.headers.set(
      "x-organization-id",
      session?.user.organizationId || "",
    );

    const organizationSlug = session?.user.organizationSlug || "";

    request.headers.set("x-organization-slug", organizationSlug || "");

    request.headers.set(
      "x-organization-domain",
      (session?.user as { organizationDomain?: string } | undefined)
        ?.organizationDomain || "",
    );

    request.headers.set("x-user-id", session?.user?.id || "");

    const sessionUser = session?.user as
      | {
          memberId?: string;
          memberStatus?: string;
          memberRole?: string;
          role?: string;
          subscriptionStatus?: string;
          subscriptionPlanTier?: string | null;
          feesExempt?: boolean;
        }
      | undefined;

    if (sessionUser?.memberStatus === "inactive") {
      if (containsAdminDashboard(nextUrl.pathname)) {
        await auth.api.signOut({ headers: request.headers });
        return NextResponse.redirect(new URL("/", request.url));
      }

      if (containsAdminApi(nextUrl.pathname)) {
        return NextResponse.json(
          { error: "Member inactive", code: "member_inactive" },
          { status: 403 },
        );
      }
    }

    request.headers.set("x-member-id", sessionUser?.memberId || "");
    request.headers.set(
      "x-member-role",
      sessionUser?.memberRole || sessionUser?.role || "",
    );

    if (sessionUser) {
      request.headers.set(
        "x-subscription-status",
        sessionUser.subscriptionStatus || "active",
      );

      if (sessionUser.feesExempt) {
        request.headers.set("x-subscription-plan-tier", "studio");
      } else if (sessionUser.subscriptionPlanTier) {
        request.headers.set(
          "x-subscription-plan-tier",
          sessionUser.subscriptionPlanTier,
        );
      }
    }

    if (resolved?.apiKey && session) {
      const key = request.headers.get("x-api-key");
      if (!key) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const contextId = await createApiRequestContext({
        userId: session.user.id,
        organizationId: session.user.organizationId,
        apiKey: resolved.apiKey,
        key,
        expiresAt: resolved.keyExpiresAt,
      });

      request.headers.set(API_REQUEST_CONTEXT_HEADER, contextId);
    }

    return next(request, event);
  };
};
