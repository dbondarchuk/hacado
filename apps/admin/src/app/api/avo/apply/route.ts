import {
  getActor,
  getMember,
  getServicesContainer,
  getSession,
  getWebsiteUrl,
} from "@/app/utils";
import { applyAvoProposal } from "@/lib/avo/apply-proposal";
import type { AvoApplyResult, AvoContext, AvoProposal } from "@hacado/ai-avo";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function proposalPrimarySurface(kind: AvoProposal["kind"]): string {
  switch (kind) {
    case "appointment":
      return "appointment";
    case "customer":
      return "customer";
    case "catalog":
      return "catalog";
    default:
      return "generic";
  }
}

const EDITOR_FORM_FILL_SURFACES = new Set([
  "blog",
  "page-builder",
  "email-builder",
  "text-message-builder",
  "gift-card-design",
  "page-header",
]);

function matchesFormFillSurface(
  context: AvoContext,
  proposal: AvoProposal,
): boolean {
  if (context.mode !== "create" && context.mode !== "edit") return false;

  const primary = proposalPrimarySurface(proposal.kind);

  if (context.surface === primary) return true;

  if (!EDITOR_FORM_FILL_SURFACES.has(context.surface)) return false;

  return proposal.kind === "generic" || proposal.kind === "catalog";
}

export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/apply")("POST");

  try {
    const session = await getSession();
    const user = session?.user;

    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      proposal?: AvoProposal;
      context?: AvoContext;
    };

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
    logger.error({ err: error }, "Avo apply failed");

    return NextResponse.json(
      { status: "error", message: "Request failed" } satisfies AvoApplyResult,
      { status: 500 },
    );
  }
}
