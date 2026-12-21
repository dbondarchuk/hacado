/** Per connected-app public request context, keyed by connected app id. */
export type PublicEventContextByApp = Record<string, Record<string, any>>;

export type EventSourceContext = {
  public?: PublicEventContextByApp;
};

export type ApiKeyEventSource = {
  id: string;
  name: string | null;
  preview: string | null;
};

export type EventSourceActorMeta = {
  apiKey?: ApiKeyEventSource;
  ip?: string | null;
  userAgent?: string | null;
};

export type EventSource =
  | {
      actor: "member" | "customer";
      actorId?: string;
      apiKey?: ApiKeyEventSource;
      ip?: string | null;
      userAgent?: string | null;
      context?: EventSourceContext;
    }
  | {
      actor: "visitor";
      actorName: string;
      ip?: string | null;
      userAgent?: string | null;
      context?: EventSourceContext;
    }
  | {
      actor: "system";
    };

/** Emits from jobs, install flows, and integrations without a signed-in member. */
export const systemEventSource: EventSource = { actor: "system" };

export function memberEventSource(
  memberId: string,
  meta?: EventSourceActorMeta,
): EventSource {
  return {
    actor: "member",
    actorId: memberId,
    apiKey: meta?.apiKey,
    ip: meta?.ip,
    userAgent: meta?.userAgent,
  };
}

export function customerEventSource(
  customerId: string,
  meta?: EventSourceActorMeta,
): EventSource {
  return {
    actor: "customer",
    actorId: customerId,
    ip: meta?.ip,
    userAgent: meta?.userAgent,
  };
}

export function visitorEventSource(visitorName: string): EventSource {
  return { actor: "visitor", actorName: visitorName };
}

/**
 * Restricts {@link EventSource.context}.public to a single connected app
 * before delivering an event to that app's subscriber.
 */
export function eventSourceForAppDelivery(
  source: EventSource,
  appId: string,
): EventSource {
  if (source.actor === "system") {
    return source;
  }

  const publicByApp = source.context?.public;
  if (!publicByApp) {
    return source;
  }

  const appContext = publicByApp[appId];
  if (!appContext) {
    const { context: _context, ...rest } = source;
    return rest;
  }

  return {
    ...source,
    context: { public: { [appId]: appContext } },
  };
}

export type EventEnvelope<T = unknown> = {
  id: string;
  type: string;
  payload: T;
  organizationId: string;
  createdAt: Date;
  source: EventSource;
};

export function envelopeForAppDelivery(
  envelope: EventEnvelope,
  appId: string,
): EventEnvelope {
  return {
    ...envelope,
    source: eventSourceForAppDelivery(envelope.source, appId),
  };
}
