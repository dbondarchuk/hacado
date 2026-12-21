import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import {
  syncedPaymentStatus,
  SyncedPaymentStatus,
} from "@hacado/types/booking";
import { sortSchema } from "@hacado/types/database";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Synced Payments
 * summary: List synced payments
 * description: Requires syncedPayment read permission. Status can be repeated or comma-separated; unrecognized values and invalid dates are ignored.
 * parameters:
 *   - name: status
 *     in: query
 *     description:
 *       x-hacado-import:
 *         module: "@hacado/types/booking"
 *         export: syncedPaymentStatus
 *         format:
 *           prefix: "Statuses: "
 *           suffix: .
 *     schema:
 *       type: string
 *   - name: limit
 *     in: query
 *     description: Maximum records.
 *     schema:
 *       type: integer
 *   - name: offset
 *     in: query
 *     description: Number of records to skip.
 *     schema:
 *       type: integer
 *   - name: externalId
 *     in: query
 *     description: External ID.
 *     schema:
 *       type: string
 *   - name: start
 *     in: query
 *     description: Start of date range.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: end
 *     in: query
 *     description: End of date range.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: sort
 *     in: query
 *     description: JSON array of sort options.
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: Synced payments.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required: [items, total]
 *           properties:
 *             items:
 *               type: array
 *               items: { $ref: "#/components/schemas/SyncedPaymentResponse" }
 *             total: { type: integer }
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient syncedPayment permission.
 * x-hacado-components:
 *   SyncedPaymentResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/booking"
 *       export: HydratedSyncedPayment
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/synced-payments")("GET");
  const auth = await requirePermission("syncedPayment", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();

  const searchParams = request.nextUrl.searchParams;

  const status = searchParams
    .getAll("status")
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter((value): value is SyncedPaymentStatus =>
      (syncedPaymentStatus as readonly string[]).includes(value),
    );

  const limit = searchParams.get("limit")
    ? Number(searchParams.get("limit"))
    : undefined;

  const offset = searchParams.get("offset")
    ? Number(searchParams.get("offset"))
    : undefined;

  const externalId = searchParams.get("externalId") || undefined;

  const startParam = searchParams.get("start");
  const endParam = searchParams.get("end");
  const start = startParam ? new Date(startParam) : undefined;
  const end = endParam ? new Date(endParam) : undefined;
  const range =
    (start && !isNaN(start.getTime())) || (end && !isNaN(end.getTime()))
      ? {
          start: start && !isNaN(start.getTime()) ? start : undefined,
          end: end && !isNaN(end.getTime()) ? end : undefined,
        }
      : undefined;

  const sortParam = searchParams.get("sort");
  let sort: ReturnType<typeof sortSchema.parse> | undefined;

  if (sortParam) {
    try {
      sort = sortSchema.parse(JSON.parse(sortParam));
    } catch {
      sort = undefined;
    }
  }

  logger.debug(
    { status, limit, offset, range, externalId, sort },
    "Listing synced payments",
  );

  const result = await servicesContainer.syncedPaymentsService.list({
    status: status.length ? status : undefined,
    range,
    externalId,
    limit,
    offset,
    sort,
  });

  return NextResponse.json(result);
}
