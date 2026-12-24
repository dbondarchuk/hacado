import {
  getActor,
  getMember,
  getServicesContainer,
  getSession,
  getWebsiteUrl,
} from "@/app/utils";
import { sensitiveErrorResponse } from "@/lib/auth/sensitive-action";
import { applyAvoProposal } from "@/lib/avo/apply-proposal";
import {
  proposalFillsOpenEditor,
  type AvoApplyRequest,
  type AvoApplyResult,
  type AvoContext,
  type AvoProposal,
} from "@hacado/ai-avo";
import { appAvoEditorSurfaces } from "@hacado/app-store/avo-editor-surfaces";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const EDITOR_FORM_FILL_SURFACES = new Set([
  ...appAvoEditorSurfaces,
  "page-builder",
  "email-builder",
  "text-message-builder",
  "page-header",
]);

function matchesFormFillSurface(
  context: AvoContext,
  proposal: AvoProposal,
): boolean {
  return proposalFillsOpenEditor(context, proposal, EDITOR_FORM_FILL_SURFACES);
}

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Apply an Avo proposal
 * description: Requires an authenticated user and organization. Some editor proposals return form_fill for the client to apply instead of saving immediately.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         x-typescript-schema:
 *           module: "@hacado/ai-avo/contracts"
 *           export: AvoApplyRequest
 *         x-typescript-component: AvoApplyInput
 * responses:
 *   "200":
 *     description: Application or form-fill result.
 *     content:
 *       application/json:
 *         schema:
 *           x-typescript-schema:
 *             module: "@hacado/ai-avo/contracts"
 *             export: AvoApplySuccessResponse
 *           x-typescript-component: AvoApplySuccessResponse
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "500":
 *     description: Request failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/apply")("POST");

  try {
    const session = await getSession();
    const user = session?.user;

    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as Partial<AvoApplyRequest>;

    if (!body.proposal || !body.context) {
      return NextResponse.json(
        { error: "proposal and context are required" },
        { status: 400 },
      );
    }

    if (matchesFormFillSurface(body.context, body.proposal)) {
      return NextResponse.json({
        status: "form_fill",
        proposal: body.proposal,
      } satisfies AvoApplyResult);
    }

    const services = await getServicesContainer();
    const actor = await getActor();
    const member = await getMember();
    const websiteUrl = await getWebsiteUrl();

    const result = await applyAvoProposal({
      services,
      user,
      actor,
      member,
      websiteUrl,
      apiRequest: request,
      proposal: body.proposal,
    });

    logger.debug(
      {
        userId: user.id,
        proposalKind: body.proposal.kind,
        status: result.status,
      },
      "Avo proposal apply",
    );

    const status = result.status === "error" ? 400 : 200;
    return NextResponse.json(result, { status });
  } catch (error) {
    const sensitiveResponse = sensitiveErrorResponse(error);
    if (sensitiveResponse) return sensitiveResponse;
    if (
      error &&
      typeof error === "object" &&
      "status" in error &&
      error.status === 403
    ) {
      return NextResponse.json(
        { status: "error", message: "Forbidden" },
        { status: 403 },
      );
    }

    logger.error({ err: error }, "Avo apply failed");

    return NextResponse.json(
      { status: "error", message: "Request failed" } satisfies AvoApplyResult,
      { status: 500 },
    );
  }
}
