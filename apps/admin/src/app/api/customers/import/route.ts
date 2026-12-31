import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import {
  CUSTOMER_IMPORT_BATCH_SIZE,
  CUSTOMER_IMPORT_SSE,
  type CustomerImportProgressCode,
} from "@/lib/customers-import";
import { getLoggerFactory } from "@hacado/logger";
import { customerSchema } from "@hacado/types/customers";
import { formatStoredPhone, normalizeToE164 } from "@hacado/utils/phone";
import { encodeSse } from "@hacado/utils/sse";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";

export const maxDuration = 300;

const rowSchema = z.object({
  row: z.number().int().positive(),
  customer: customerSchema,
  sourceId: z.string().trim().max(256).optional(),
});

const requestSchema = z.object({
  customers: z.array(rowSchema).min(1).max(CUSTOMER_IMPORT_BATCH_SIZE),
});

/**
 * @openapi
 * operationId: importCustomers
 * tags:
 *   - Customers
 * summary: Import customers
 * description: Requires customer create permission. Imports a batch of customers and streams progress as server-sent events. Duplicate email, phone, or source ID rows are skipped.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - customers
 *         properties:
 *           customers:
 *             type: array
 *             minItems: 1
 *             maxItems: 1000
 *             items:
 *               type: object
 *               required:
 *                 - row
 *                 - customer
 *               properties:
 *                 row:
 *                   type: integer
 *                   minimum: 1
 *                 customer:
 *                   x-zod-schema: customerSchema
 *                 sourceId:
 *                   type: string
 *                   maxLength: 256
 * responses:
 *   "200":
 *     description: Import progress event stream.
 *     content:
 *       text/event-stream:
 *         schema:
 *           type: string
 *   "400":
 *     description: Invalid request
 *   "401":
 *     description: Missing, invalid, expired, or revoked credentials
 *   "403":
 *     description: The user does not have access
 *   "500":
 *     description: Request failed
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/customers/import")("POST");
  const auth = await requirePermission("customer", "create", logger);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    logger.warn({ error: parsed.error }, "Invalid customer import request");
    return NextResponse.json({ code: "invalid_request" }, { status: 400 });
  }

  const rows = parsed.data.customers;
  logger.debug({ count: rows.length }, "Processing customer import request");

  const services = await getServicesContainer();
  const actor = await getActor();
  const signal = request.signal;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data?: unknown) => {
        if (signal.aborted) return;

        controller.enqueue(encodeSse(event, data));
      };

      let imported = 0;
      let failed = 0;

      try {
        send(CUSTOMER_IMPORT_SSE.start, { total: rows.length });

        const lookups = rows.map((item) => {
          const phone = item.customer.phone
            ? normalizeToE164(item.customer.phone) || ""
            : "";

          return {
            id: item.sourceId,
            email: item.customer.email.trim().toLowerCase(),
            phone,
          };
        });

        const duplicates = signal.aborted
          ? lookups.map(() => null)
          : await services.customersService.findImportDuplicates(lookups);

        const claimed = new Set<string>();

        for (let index = 0; index < rows.length; index++) {
          if (signal.aborted) {
            logger.warn(
              { imported, failed, total: rows.length },
              "Customer import aborted",
            );

            send(CUSTOMER_IMPORT_SSE.error, { code: "aborted" });
            return;
          }

          const item = rows[index];
          const lookup = lookups[index];
          const phone = lookup.phone;

          if (item.customer.phone && !phone) {
            failed++;
            send(CUSTOMER_IMPORT_SSE.progress, {
              row: item.row,
              ok: false,
              code: "invalid_request" satisfies CustomerImportProgressCode,
            });

            continue;
          }

          const keys = identityKeys(lookup);
          const inBatch = keys.some((key) => claimed.has(key));
          if (inBatch || duplicates[index]) {
            failed++;
            send(CUSTOMER_IMPORT_SSE.progress, {
              row: item.row,
              ok: false,
              code: "duplicate" satisfies CustomerImportProgressCode,
            });

            continue;
          }

          try {
            await services.customersService.createCustomer(
              {
                ...item.customer,
                email: lookup.email,
                phone: phone
                  ? formatStoredPhone(item.customer.phone) ||
                    formatStoredPhone(phone) ||
                    phone
                  : "",
                importSourceId: item.sourceId,
              },
              actor,
            );

            for (const key of keys) claimed.add(key);

            imported++;
            send(CUSTOMER_IMPORT_SSE.progress, {
              row: item.row,
              ok: true,
            });
          } catch (error) {
            logger.error(
              { error, row: item.row },
              "Customer import row failed",
            );

            failed++;
            send(CUSTOMER_IMPORT_SSE.progress, {
              row: item.row,
              ok: false,
              code: "failed" satisfies CustomerImportProgressCode,
            });
          }
        }

        logger.debug(
          { imported, failed, total: rows.length },
          "Customer import stream finished",
        );

        send(CUSTOMER_IMPORT_SSE.done, {
          imported,
          failed,
          total: rows.length,
        });
      } catch (error) {
        logger.error({ error }, "Customer import failed");
        send(CUSTOMER_IMPORT_SSE.error, { code: "import_failed" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      Connection: "keep-alive",
      "Content-Encoding": "none",
      "Cache-Control": "private, no-cache, no-transform",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}

function identityKeys(input: { id?: string; email: string; phone: string }) {
  const keys: string[] = [];
  if (input.email) keys.push(`email:${input.email}`);

  const digits = input.phone.replace(/\D/g, "");
  if (digits) keys.push(`phone:${digits}`);

  if (input.id) keys.push(`id:${input.id}`);

  return keys;
}
