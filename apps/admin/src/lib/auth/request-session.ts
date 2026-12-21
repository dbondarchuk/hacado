import { auth } from "@/app/auth";

import { getApiKeyOrganization } from "@/lib/auth/api-key-organization";
import { getApiKeyRateLimitError } from "@/lib/auth/api-key-rate-limit";
import { buildApiKeySession } from "@/lib/auth/api-key-session";

/** Resolve API credentials independently of browser sessions. */
export async function resolveRequestSession(headers: Headers) {
  const key = headers.get("x-api-key");
  if (key === null) {
    const session = await auth.api.getSession({
      headers,
      query: { disableCookieCache: true },
    });

    return session ? { session, apiKey: null } : null;
  }

  if (!key) return null;

  const verification = await auth.api.verifyApiKey({ body: { key } });
  if (!verification.valid || !verification.key) {
    const rateLimit = getApiKeyRateLimitError(verification.error);
    if (rateLimit) throw rateLimit;

    return null;
  }

  const organizationId = getApiKeyOrganization(verification.key.metadata);
  if (!organizationId) return null;

  const session = await buildApiKeySession({
    userId: verification.key.referenceId,
    organizationId,
    keyId: verification.key.id,
    expiresAt: verification.key.expiresAt ?? null,
  });

  if (!session) return null;

  return {
    session,
    keyExpiresAt: verification.key.expiresAt ?? null,
    apiKey: {
      id: verification.key.id,
      name: verification.key.name ?? null,
      preview: verification.key.start ?? null,
    },
  };
}
