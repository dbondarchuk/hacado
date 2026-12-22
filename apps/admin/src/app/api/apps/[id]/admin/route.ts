import { NextResponse } from "next/server";

const notFound = () =>
  NextResponse.json({ error: "unknown_handler" }, { status: 404 });

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: App admin route root
 * responses:
 *   "404":
 *     description: Specify an app-specific admin route.
 */
export const POST = notFound;
