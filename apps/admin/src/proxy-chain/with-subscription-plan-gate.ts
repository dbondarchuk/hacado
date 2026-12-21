import { BRAND_SETTINGS_UPGRADE_URL } from "@hacado/services/billing";
import type { SubscriptionFeature } from "@hacado/types/billing";
import { BillingPlanTier } from "@hacado/types/billing";
import { canUseFeature } from "@hacado/utils/subscription";
import { NextFetchEvent, NextRequest, NextResponse } from "next/server";
import { MiddlewareProxy } from "./types";
import { containsAdminApi } from "./utils";

function blockedResponse() {
  return NextResponse.json(
    {
      success: false,
      code: "subscription_upgrade_required",
      message: "This feature requires a Solo subscription.",
      settingsUrl: BRAND_SETTINGS_UPGRADE_URL,
    },
    { status: 402 },
  );
}

const API_FEATURE_RULES: Array<{
  prefix: string;
  feature: SubscriptionFeature;
  methods?: string[];
}> = [
  { prefix: "/api/payments", feature: "financials" },
  { prefix: "/api/synced-payments", feature: "financials" },
  { prefix: "/api/discounts", feature: "discounts" },
  { prefix: "/api/gift-cards", feature: "giftCards" },
  { prefix: "/api/packages", feature: "packages" },
  { prefix: "/api/customer-packages", feature: "packages" },
  {
    prefix: "/api/organization/custom-domain",
    feature: "customDomain",
    methods: ["POST"],
  },
];

export const withSubscriptionPlanGate: MiddlewareProxy = (next) => {
  return async (request: NextRequest, event: NextFetchEvent) => {
    if (!containsAdminApi(request.nextUrl.pathname)) {
      return next(request, event);
    }

    if (!request.headers.get("x-user-id")) {
      return next(request, event);
    }

    const planTier = (request.headers.get("x-subscription-plan-tier") ||
      null) as BillingPlanTier | null;

    const path = request.nextUrl.pathname;
    const method = request.method.toUpperCase();

    for (const rule of API_FEATURE_RULES) {
      if (!path.startsWith(rule.prefix)) continue;
      if (rule.methods && !rule.methods.includes(method)) continue;
      if (!canUseFeature(planTier, rule.feature)) {
        return blockedResponse();
      }
    }

    return next(request, event);
  };
};
