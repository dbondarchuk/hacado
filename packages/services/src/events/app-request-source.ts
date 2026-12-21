import type { EventSource } from "@hacado/types/events";
import { AsyncLocalStorage } from "node:async_hooks";

type Context = { organizationId: string; source: EventSource };
const storage = new AsyncLocalStorage<Context>();

export function getAppRequestSource(
  organizationId: string,
): EventSource | undefined {
  const context = storage.getStore();
  return context?.organizationId === organizationId
    ? context.source
    : undefined;
}

export function runWithAppRequestSource<T>(
  organizationId: string,
  source: EventSource | undefined,
  run: () => T,
): T {
  return source ? storage.run({ organizationId, source }, run) : run();
}

/** Attach request metadata only to events attributed to the same member and organization. */
export function addAppRequestSourceMetadata(
  organizationId: string,
  source: EventSource,
): EventSource {
  const context = storage.getStore();
  if (
    !context ||
    context.organizationId !== organizationId ||
    source.actor !== "member" ||
    context.source.actor !== "member" ||
    !source.actorId ||
    source.actorId !== context.source.actorId
  ) {
    return source;
  }

  const apiKey = context.source.apiKey ?? source.apiKey;
  const ip = source.ip ?? context.source.ip;
  const userAgent = source.userAgent ?? context.source.userAgent;
  return {
    ...source,
    ...(apiKey ? { apiKey } : {}),
    ...(ip != null ? { ip } : {}),
    ...(userAgent != null ? { userAgent } : {}),
  };
}
