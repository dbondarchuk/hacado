import { auth, enrichSession } from "@/app/auth";
import { isApiKeyOrganizationAuthorized } from "@/lib/auth/api-key-organization";

/** Rebuild a token session only for its bound active organization. */
export async function buildApiKeySession(input: {
  userId: string;
  organizationId: string;
  keyId: string;
  expiresAt: Date | null;
}) {
  const user = await (
    await auth.$context
  ).internalAdapter.findUserById(input.userId);

  if (!user) return null;

  const now = new Date();
  const tokenSession = {
    id: input.keyId,
    userId: input.userId,
    token: "",
    createdAt: now,
    updatedAt: now,
    expiresAt: input.expiresAt ?? now,
    activeOrganizationId: input.organizationId,
  };

  const session = await enrichSession({ user, session: tokenSession });

  if (!isApiKeyOrganizationAuthorized(session.user, input.organizationId)) {
    return null;
  }

  return session;
}
