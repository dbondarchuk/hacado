import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";

const lookupSchema = z.object({
  key: z.string().trim().min(1).max(64),
  id: z.string().trim().max(256).optional(),
  email: z.string().max(256),
  phone: z.string().max(32),
});

const requestSchema = z.object({
  lookups: z.array(lookupSchema).max(5000),
});

/**
 * @openapi
 * operationId: previewCustomerImport
 * tags:
 *   - Customers
 * summary: Preview customer import duplicates
 * description: Requires customer create permission. Checks email, phone, and optional source ID lookups against existing customers.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - lookups
 *         properties:
 *           lookups:
 *             type: array
 *             maxItems: 5000
 *             items:
 *               type: object
 *               required:
 *                 - key
 *                 - email
 *                 - phone
 *               properties:
 *                 key:
 *                   type: string
 *                   minLength: 1
 *                   maxLength: 64
 *                 id:
 *                   type: string
 *                   maxLength: 256
 *                 email:
 *                   type: string
 *                   maxLength: 256
 *                 phone:
 *                   type: string
 *                   maxLength: 32
 * responses:
 *   "200":
 *     description: Matching existing customers for the supplied lookups.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - duplicates
 *           properties:
 *             duplicates:
 *               type: array
 *               items:
 *                 type: object
 *                 required:
 *                   - key
 *                   - id
 *                   - name
 *                 properties:
 *                   key:
 *                     type: string
 *                   id:
 *                     type: string
 *                   name:
 *                     type: string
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
  const logger = getLoggerFactory("AdminAPI/customers/import/preview")("POST");
  const auth = await requirePermission("customer", "create", logger);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    logger.warn(
      { error: parsed.error },
      "Invalid customer import preview request",
    );

    return NextResponse.json({ code: "invalid_request" }, { status: 400 });
  }

  logger.debug(
    { count: parsed.data.lookups.length },
    "Processing customer import preview request",
  );

  const services = await getServicesContainer();
  try {
    const matches = await services.customersService.findImportDuplicates(
      parsed.data.lookups.map((lookup) => ({
        id: lookup.id,
        email: lookup.email,
        phone: lookup.phone,
      })),
    );

    const duplicates = parsed.data.lookups.flatMap((lookup, index) => {
      const match = matches[index];
      if (!match) return [];

      return [
        {
          key: lookup.key,
          id: match._id,
          name: match.name,
        },
      ];
    });

    logger.debug(
      { count: parsed.data.lookups.length, duplicates: duplicates.length },
      "Customer import preview completed",
    );

    return NextResponse.json({ duplicates });
  } catch (error) {
    logger.error({ error }, "Customer import preview failed");
    return NextResponse.json({ code: "preview_failed" }, { status: 500 });
  }
}
