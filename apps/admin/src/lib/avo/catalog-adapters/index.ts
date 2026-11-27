import { addonCatalogAdapter } from "./addon";
import { discountCatalogAdapter } from "./discount";
import { fieldCatalogAdapter } from "./field";
import { giftCardCatalogAdapter } from "./gift-card";
import { packageCatalogAdapter } from "./package";
import { serviceCatalogAdapter } from "./service";
import type { CatalogEntityAdapter } from "./types";

const adapters: CatalogEntityAdapter[] = [
  serviceCatalogAdapter,
  addonCatalogAdapter,
  fieldCatalogAdapter,
  discountCatalogAdapter,
  packageCatalogAdapter,
  giftCardCatalogAdapter,
];

export const catalogEntityAdapters: Record<string, CatalogEntityAdapter> =
  Object.fromEntries(adapters.map((adapter) => [adapter.entityType, adapter]));

export function getCatalogEntityAdapter(
  entityType: string,
): CatalogEntityAdapter | undefined {
  return catalogEntityAdapters[entityType];
}

export type {
  CatalogApplyContext,
  CatalogApplyResult,
  CatalogEntityAdapter,
} from "./types";
