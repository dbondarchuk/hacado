import type { EventSource } from "@hacado/types/events";
import type { IServicesContainer } from "@hacado/types/services";

export type CatalogApplyContext = {
  services: IServicesContainer;
  actor: EventSource;
};

export type CatalogApplyResult = {
  id?: string;
  editHref?: string;
};

export type CatalogEntityAdapter = {
  entityType: string;
  apply: (
    ctx: CatalogApplyContext,
    action: string,
    payload: Record<string, unknown>,
  ) => Promise<CatalogApplyResult>;
};
