"use client";
import type {
  InsightPreparation,
  InsightTarget,
} from "@hacado/types/avo-insights";
import type { ComponentType } from "react";
import { PAYMENT_LINKS_APP_NAME } from "./apps/payment-links/const";
import { PaymentLinkInsightMaterial } from "./apps/payment-links/insight-material";

export type AppInsightMaterialViewProps = {
  preparation: InsightPreparation;
  busy: boolean;
  allowActions: boolean;
  onSave: () => void;
  target?: InsightTarget;
  preferredAction?: string;
};

/** App UI stays in its owning app; core only selects a registered view. */
export const AppInsightMaterialViews: Record<
  string,
  ComponentType<AppInsightMaterialViewProps>
> = {
  [PAYMENT_LINKS_APP_NAME]: PaymentLinkInsightMaterial,
};
