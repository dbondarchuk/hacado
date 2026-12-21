import type { ApiKeyEventSource } from "@hacado/types/events";
import { createHash, timingSafeEqual } from "node:crypto";
import * as z from "zod";

export const API_REQUEST_CONTEXT_HEADER = "x-internal-api-request-context";
const PREFIX = "auth:api-request:";
const TTL_SECONDS = 15 * 60;

const contextSchema = z.object({
  userId: z.string().min(1),
  organizationId: z.string().min(1),
  expiresAt: z.string().datetime().nullable(),
  keyDigest: z.string().regex(/^[a-f0-9]{64}$/),
  apiKey: z.object({
    id: z.string().min(1),
    name: z.string().nullable(),
    preview: z.string().nullable(),
  }),
});

type Cache = {
  set(
    key: string,
    value: string,
    expiry: "EX",
    seconds: number,
  ): Promise<string | null>;
  get(key: string): Promise<string | null>;
};

function digest(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

export function createApiRequestContextStore<T>(
  cache: Cache,
  buildSession: (input: {
    userId: string;
    organizationId: string;
    keyId: string;
    expiresAt: Date | null;
  }) => Promise<T | null>,
) {
  return {
    async create(input: {
      userId: string;
      organizationId: string;
      apiKey: ApiKeyEventSource;
      key: string;
      expiresAt: Date | null;
    }) {
      // A verified key always belongs to the same user and organization. Reuse
      // its context so concurrent requests do not allocate one Redis key each.
      const id = digest(
        JSON.stringify([input.apiKey.id, input.userId, input.organizationId]),
      );

      const result = await cache.set(
        `${PREFIX}${id}`,
        JSON.stringify({
          userId: input.userId,
          organizationId: input.organizationId,
          expiresAt: input.expiresAt?.toISOString() ?? null,
          apiKey: input.apiKey,
          keyDigest: digest(input.key),
        }),
        "EX",
        TTL_SECONDS,
      );

      if (result !== "OK") {
        throw new Error("Could not create API request context");
      }

      return id;
    },
    async read(headers: Headers) {
      const id = headers.get(API_REQUEST_CONTEXT_HEADER);
      const key = headers.get("x-api-key");
      if (!id || !/^[0-9a-f]{64}$/.test(id) || !key) return null;

      const raw = await cache.get(`${PREFIX}${id}`);
      if (!raw) return null;

      let value: unknown;
      try {
        value = JSON.parse(raw);
      } catch {
        return null;
      }

      const parsed = contextSchema.safeParse(value);
      if (!parsed.success) return null;

      const expiresAt = parsed.data.expiresAt
        ? new Date(parsed.data.expiresAt)
        : null;

      if (expiresAt && expiresAt.getTime() <= Date.now()) return null;

      const expected = Buffer.from(parsed.data.keyDigest, "hex");
      const actual = Buffer.from(digest(key), "hex");
      if (!timingSafeEqual(expected, actual)) return null;

      const session = await buildSession({
        userId: parsed.data.userId,
        organizationId: parsed.data.organizationId,
        keyId: parsed.data.apiKey.id,
        expiresAt,
      });

      return session ? { session, apiKey: parsed.data.apiKey } : null;
    },
  };
}
