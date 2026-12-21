import { getServicesContainer, getUser } from "@/app/utils";
import { requireCanReadAppointment } from "@/lib/auth/require-appointment-read";
import { requirePermission } from "@/lib/auth/require-permission";
import { buildPaymentsExportCsv } from "@/lib/payments-export-csv";
import { paymentsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/payments";
import { getI18nAsync } from "@hacado/i18n/server";
import { getLoggerFactory } from "@hacado/logger";
import { PaymentsExportLimitExceededError } from "@hacado/services/payments";
import { PAYMENTS_EXPORT_MAX_ROWS } from "@hacado/types/booking";
import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Payments
 * summary: Export payments as CSV
 * parameters:
 *   - name: search
 *     in: query
 *     description: Search text.
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     description: JSON array of sort options.
 *     schema:
 *       type: string
 *   - name: type
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: method
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: status
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: customerId
 *     in: query
 *     description: Comma-separated IDs; only the first is used.
 *     schema:
 *       type: string
 *   - name: appointmentId
 *     in: query
 *     description: Comma-separated IDs; only the first is used.
 *     schema:
 *       type: string
 *   - name: start
 *     in: query
 *     description: Start date.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: end
 *     in: query
 *     description: End date.
 *     schema:
 *       type: string
 *       format: date-time
 * responses:
 *   "200":
 *     description: CSV file.
 *     content:
 *       text/csv:
 *         schema:
 *           type: string
 *   "413":
 *     description: Export row limit exceeded.
 *   "500":
 *     description: Export failed.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/payments/export")("GET");

  const servicesContainer = await getServicesContainer();
  const t = await getI18nAsync("admin");

  const params = paymentsSearchParamsLoader(request.nextUrl.searchParams);

  const start = params.start ?? undefined;
  const end = params.end ?? undefined;
  const range =
    start || end
      ? {
          start,
          end,
        }
      : undefined;

  const customerId = params.customerId?.[0] ?? undefined;
  const appointmentId = params.appointmentId?.[0] ?? undefined;
  const user = await getUser();
  if (!hasPermission(user, "billing", "read")) {
    const permission = appointmentId
      ? await requireCanReadAppointment(appointmentId, logger)
      : customerId
        ? await requirePermission("customer", "read", logger)
        : await requirePermission("billing", "read", logger);

    if (!permission.ok) return permission.response;
  }

  const search = params.search ?? undefined;
  const type = params.type ?? undefined;
  const method = params.method ?? undefined;
  const status = params.status ?? undefined;
  const sort = params.sort ?? undefined;

  logger.debug(
    {
      range,
      customerId,
      appointmentId,
      search,
      type,
      method,
      status,
      sort,
    },
    "Exporting payments",
  );

  try {
    const payments = await servicesContainer.paymentsService.listForExport({
      range,
      customerId,
      appointmentId,
      search,
      type,
      method,
      status,
      sort,
    });

    const csv = buildPaymentsExportCsv(payments, t);
    const filename = `payments-${new Date().toISOString().slice(0, 10)}.csv`;
    const body = `\uFEFF${csv}`;

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof PaymentsExportLimitExceededError) {
      logger.warn(
        { count: error.count, limit: error.limit },
        "Payments export limit exceeded",
      );

      return NextResponse.json(
        {
          success: false,
          code: "export_limit_exceeded",
          message: t("paymentsList.exportCsvTooMany", {
            limit: PAYMENTS_EXPORT_MAX_ROWS,
          }),
          limit: error.limit,
          count: error.count,
        },
        { status: 413 },
      );
    }

    logger.error({ error }, "Failed to export payments");

    return NextResponse.json(
      {
        success: false,
        code: "export_failed",
        message: t("paymentsList.exportCsvError"),
      },
      { status: 500 },
    );
  }
}
