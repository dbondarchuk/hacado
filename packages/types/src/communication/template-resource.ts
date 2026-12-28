import type { SubscriptionFeature } from "../billing";
import type { RequiredPermission } from "../users";

/** A resource selected for rendering; arguments are always resolved by the server. */
export type TemplateResourceReference = {
  provider: string;
  asset: string;
  resourceId: string;
  revision: string;
};

export type TemplateResourceDefinition = {
  provider: string;
  asset: string;
  roots: string[];
  guardRoot?: string;
  linkRoot?: string;
  feature?: SubscriptionFeature;
  permissions: RequiredPermission[];
  label: string;
  insightLabel?: string;
  suggestedForDetectors?: string[];
  hint?: string;
  examples?: Record<string, unknown>;
  instructions?: string;
  requiredVariables?: string[];
  privateVariables?: string[];
};
