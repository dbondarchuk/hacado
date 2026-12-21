import { getSession } from "@/app/utils";
import { GeoapifyService } from "@/utils/geoapify.service";
import { addressesSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/addresses";
import { getLoggerFactory } from "@hacado/logger";
import type { Country } from "@hacado/types/utils";
import { countryOptions } from "@hacado/types/utils";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const MIN_SEARCH_LENGTH = 2;

function parseCountryBias(
  value: string | null | undefined,
): Country | undefined {
  if (!value) return undefined;

  const upper = value.trim().toUpperCase();
  return (countryOptions as readonly string[]).includes(upper)
    ? (upper as Country)
    : undefined;
}

/**
 * @openapi
 * tags:
 *   - Addresses
 * summary: Search address suggestions
 * description: Returns an empty list for a search shorter than two characters or a page above 1. Country is a soft ranking bias, not a filter.
 * parameters:
 *   - name: search
 *     in: query
 *     schema:
 *       type: string
 *   - name: country
 *     in: query
 *     schema:
 *       type: string
 *     description: Supported ISO alpha-2 country code.
 *   - name: page
 *     in: query
 *     schema:
 *       type: integer
 *       default: 1
 *   - name: limit
 *     in: query
 *     schema:
 *       type: integer
 *       minimum: 1
 *       maximum: 20
 *       default: 10
 * responses:
 *   "200":
 *     description: Matching address suggestions.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - items
 *             - total
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 type: object
 *                 required:
 *                   - id
 *                 properties:
 *                   id:
 *                     type: string
 *                   streetAddress:
 *                     type: string
 *                   addressLocality:
 *                     type: string
 *                   addressRegion:
 *                     type: string
 *                   postalCode:
 *                     type: string
 *                   addressCountry:
 *                     type: string
 *             total:
 *               type: integer
 *   "401":
 *     description: Authentication required.
 *   "502":
 *     description: Address provider request failed.
 *   "503":
 *     description: Address suggestions are not configured.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/addresses/suggestions")("GET");
  const session = await getSession();
  if (!session) {
    logger.warn("Unauthorized");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const service = new GeoapifyService();
  if (!service.isConfigured()) {
    logger.warn("Geoapify is not configured");
    return NextResponse.json(
      { error: "Address suggestions are not configured" },
      { status: 503 },
    );
  }

  const params = addressesSearchParamsLoader(request.nextUrl.searchParams);
  const page = Math.max(1, params.page);
  const limit = Math.min(20, Math.max(1, params.limit));
  const search = params.search?.trim() || undefined;
  const countryBias = parseCountryBias(params.country);

  if (!search || search.length < MIN_SEARCH_LENGTH) {
    return NextResponse.json({ items: [], total: 0 });
  }

  // Geoapify autocomplete has no offset; only the first page is fetched.
  if (page > 1) {
    return NextResponse.json({ items: [], total: 0 });
  }

  try {
    const result = await service.autocomplete({
      text: search,
      limit,
      countryBias,
    });

    logger.debug(
      {
        page,
        limit,
        search,
        countryBias,
        total: result.total,
        count: result.items.length,
      },
      "Address suggestions retrieved",
    );

    return NextResponse.json(result);
  } catch (error) {
    logger.error({ error }, "Address suggestions failed");
    return NextResponse.json(
      { error: "Failed to fetch address suggestions" },
      { status: 502 },
    );
  }
}
