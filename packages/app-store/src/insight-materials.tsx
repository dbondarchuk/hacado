"use client";
import type {
  InsightPreparation,
  InsightTarget,
} from "@hacado/types/avo-insights";
import type { ComponentType } from "react";
import { GOOGLE_BUSINESS_PROFILE_APP_NAME } from "./apps/google-business-profile/const";
import { GoogleBusinessProfileInsightMaterial } from "./apps/google-business-profile/insights/insight-material";
import { PAYMENT_LINKS_APP_NAME } from "./apps/payment-links/const";
import { PaymentLinkInsightMaterial } from "./apps/payment-links/insight-material";

export type AppInsightMaterialViewProps = {
  preparation: InsightPreparation;
  busy: boolean;
  allowActions: boolean;
  onSave: () => void;
  target?: InsightTarget;
  preferredAction?: string;
  /** Preview body vs the shared action row next to Regenerate. */
  section?: "preview" | "actions";
};

/** App UI stays in its owning app; core only selects a registered view. */
export const AppInsightMaterialViews: Record<
  string,
  ComponentType<AppInsightMaterialViewProps>
> = {
  [PAYMENT_LINKS_APP_NAME]: PaymentLinkInsightMaterial,
  [GOOGLE_BUSINESS_PROFILE_APP_NAME]: GoogleBusinessProfileInsightMaterial,
};
