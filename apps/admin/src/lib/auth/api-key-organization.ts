/** Read the server-assigned organization binding from a token. */
export function getApiKeyOrganization(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return null;
  }

  const id = (metadata as { organizationId?: unknown }).organizationId;
  return typeof id === "string" && id.trim() ? id : null;
}

/** Never fall back to another organization after the bound membership is removed. */
export function isApiKeyOrganizationAuthorized(
  user: { organizationId?: string; memberId?: string; memberStatus?: string },
  organizationId: string,
) {
  return (
    user.organizationId === organizationId &&
    !!user.memberId &&
    user.memberStatus === "active"
  );
}
