import { APIError } from "better-auth/api";

/** Ignore client-supplied bindings and make the stored binding immutable. */
export async function enforceApiKeyOrganization(
  ctx: { path?: string; body?: Record<string, unknown> | null },
  getActiveOrganization: () => Promise<string | null>,
) {
  if (ctx.path === "/api-key/create") {
    const organizationId = await getActiveOrganization();
    if (!organizationId) throw new APIError("UNAUTHORIZED");

    return { context: { body: { ...ctx.body, metadata: { organizationId } } } };
  }

  if (ctx.path === "/api-key/update" && ctx.body?.metadata !== undefined) {
    throw new APIError("FORBIDDEN");
  }
}
