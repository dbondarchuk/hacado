import { getOrganizationIdAndSlug, getSession } from "@/app/utils";
import { updateAvoPresence } from "@hacado/avo-runtime/presence";
import { getLoggerFactory } from "@hacado/logger";
import { unstable_rethrow } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/presence")("POST");
  try {
    const user = (await getSession())?.user;
    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { organizationId } = await getOrganizationIdAndSlug();
    if (organizationId !== user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    if (
      typeof body?.tabId !== "string" ||
      !/^[a-zA-Z0-9-]{1,100}$/.test(body.tabId) ||
      typeof body.visible !== "boolean" ||
      (body.avoOpen !== undefined && typeof body.avoOpen !== "boolean")
    ) {
      return NextResponse.json({ error: "Invalid presence" }, { status: 400 });
    }

    await updateAvoPresence(
      { organizationId, userId: user.id },
      body.tabId,
      body.visible,
      body.avoOpen ?? false,
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    unstable_rethrow(error);
    logger.error({ err: error }, "Failed to update Avo presence");
    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}
