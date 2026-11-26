import { buildDemoTemplateArguments } from "@/app/api/templates/demo-arguments";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-cache";
export const revalidate = 10;

export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/templates-arguments-demo")("GET");
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing templates arguments demo API request",
  );

  const searchParams = request.nextUrl.searchParams;
  const demoArguments = await buildDemoTemplateArguments({
    includeAppointment: searchParams.get("noAppointment") !== "true",
  });

  logger.debug({}, "Successfully retrieved demo template arguments");

  const headers = new Headers();
  headers.append("Cache-Control", "private, max-age=10");

  return NextResponse.json(demoArguments, { headers });
}
