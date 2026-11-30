import {
  createLoader,
  createSearchParamsCache,
  createSerializer,
  createStandardSchemaV1,
  inferParserType,
  parseAsArrayOf,
  parseAsBoolean,
  parseAsString,
} from "nuqs/server";

import { baseSearchParams } from "./base";

/** Admin assets table default when the visibility filter is unset. */
export const ASSETS_TABLE_IS_PRIVATE_DEFAULT = [true, false] as boolean[];

export const assetsSearchParams = {
  ...baseSearchParams,
  customerId: parseAsArrayOf(parseAsString),
  appointmentId: parseAsArrayOf(parseAsString),
  accept: parseAsArrayOf(parseAsString),
  /**
   * false = public/, true = private.
   * No parser default: API treats omit/empty as both; selectors pass `[false]` for public-only.
   * Assets table UI defaults to both via `ASSETS_TABLE_IS_PRIVATE_DEFAULT`.
   */
  isPrivate: parseAsArrayOf(parseAsBoolean),
  sort: baseSearchParams.sort.withDefault([
    {
      id: "uploadedAt",
      desc: true,
    },
  ]),
};

export const assetsSearchParamsCache =
  createSearchParamsCache(assetsSearchParams);

export const serializeAssetsSearchParams = createSerializer(assetsSearchParams);
export const assetsSearchParamsSchema =
  createStandardSchemaV1(assetsSearchParams);

export type AssetsSearchParams = Partial<
  inferParserType<typeof assetsSearchParams>
>;

export const assetsSearchParamsLoader = createLoader(assetsSearchParams);
