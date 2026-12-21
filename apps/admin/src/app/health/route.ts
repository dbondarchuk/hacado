import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Health
 * summary: Check application health
 * responses:
 *   "200":
 *     description: The application is running.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - status
 *           properties:
 *             status:
 *               const: ok
 */
export function GET() {
  return NextResponse.json({ status: "ok" });
}
