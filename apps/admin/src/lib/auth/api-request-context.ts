import { buildApiKeySession } from "@/lib/auth/api-key-session";
import { createApiRequestContextStore } from "@/lib/auth/api-request-context-core";
import { getRedisClient } from "@hacado/services/bullmq";
import type { ApiKeyEventSource } from "@hacado/types/events";

export { API_REQUEST_CONTEXT_HEADER } from "@/lib/auth/api-request-context-core";

export const createApiRequestContext = (input: {
  userId: string;
  organizationId: string;
  apiKey: ApiKeyEventSource;
  key: string;
  expiresAt: Date | null;
}) =>
  createApiRequestContextStore(getRedisClient(), buildApiKeySession).create(
    input,
  );

export const readApiRequestContext = (headers: Headers) =>
  createApiRequestContextStore(getRedisClient(), buildApiKeySession).read(
    headers,
  );
