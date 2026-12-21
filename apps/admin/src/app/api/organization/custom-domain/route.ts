import {
  getActor,
  getOrganizationIdAndSlug,
  getServicesContainer,
} from "@/app/utils";
import {
  assertAndConsumeCritical,
  sensitiveErrorResponse,
} from "@/lib/auth/sensitive-action";
import { organizationDomainSchema } from "@hacado/api-sdk/admin/schemas/organization";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { validateCustomDomainDns } from "@hacado/utils/server";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Organization
 * summary: Set the organization domain
 * description: Validates the domain's DNS configuration and requires a critical domain-change grant scoped to the domain.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/OrganizationDomainInput"
 * responses:
 *   "200":
 *     description: Domain updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid domain or DNS configuration.
 *   "409":
 *     description: Domain already in use.
 *   default:
 *     description: Sensitive-action verification error.
 * x-hacado-components:
 *   OrganizationDomainInput:
 *     x-zod-schema:
 *       module: "@hacado/api-sdk/admin/schemas/organization"
 *       export: organizationDomainSchema
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/organization/custom-domain")(
    "POST",
  );

  const servicesContainer = await getServicesContainer();
  const body = await request.json();
  const { data, success, error } = organizationDomainSchema.safeParse(body);

  if (!success) {
    logger.warn({ error }, "Invalid custom domain payload");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  const { organizationSlug } = await getOrganizationIdAndSlug();
  const publicDomain = process.env.PUBLIC_DOMAIN?.trim();
  const expectedCnameHost = publicDomain
    ? `${organizationSlug}.${publicDomain}`
    : undefined;

  const expectedARecordIp =
    process.env.CUSTOM_DOMAIN_A_RECORD_IP?.trim() || undefined;

  const dnsResult = await validateCustomDomainDns({
    domain: data.domain,
    expectedARecordIp,
    expectedCnameHost,
  });

  if (!dnsResult.ok) {
    logger.warn(
      { customDomain: data.domain },
      "Custom domain DNS is not configured",
    );

    return NextResponse.json(
      {
        error: "DNS is not configured correctly for this domain",
        success: false,
        code: "dns_not_configured",
      },
      { status: 400 },
    );
  }

  try {
    await assertAndConsumeCritical({
      action: "domain-change",
      resourceId: data.domain,
    });

    await servicesContainer.organizationService.setDomain(
      data.domain,
      await getActor(),
    );
  } catch (error) {
    const sensitiveResponse = sensitiveErrorResponse(error);

    if (sensitiveResponse) return sensitiveResponse;

    if (error instanceof Error && error.name === "domain_already_in_use") {
      logger.warn({ customDomain: data.domain }, "Domain is already in use");
      return NextResponse.json(
        {
          error: "Domain is already in use",
          success: false,
          code: "domain_already_in_use",
        },
        { status: 409 },
      );
    }

    throw error;
  }

  logger.debug({ customDomain: data.domain }, "Custom domain updated");
  return NextResponse.json(okStatus, { status: 200 });
}

/**
 * @openapi
 * tags:
 *   - Organization
 * summary: Remove the organization domain
 * description: Requires a critical domain-change grant.
 * responses:
 *   "200":
 *     description: Domain updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   default:
 *     description: Sensitive-action verification error.
 */
export async function DELETE() {
  const logger = getLoggerFactory("AdminAPI/organization/custom-domain")(
    "DELETE",
  );

  try {
    await assertAndConsumeCritical({
      action: "domain-change",
    });

    const servicesContainer = await getServicesContainer();
    await servicesContainer.organizationService.setDomain(
      undefined,
      await getActor(),
    );

    logger.debug("Custom domain removed");
    return NextResponse.json(okStatus, { status: 200 });
  } catch (error) {
    const sensitiveResponse = sensitiveErrorResponse(error);

    if (sensitiveResponse) return sensitiveResponse;

    throw error;
  }
}
