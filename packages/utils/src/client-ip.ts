/** Headers used to discover the client IP at the edge (before we normalize). */
export const EDGE_CLIENT_IP_HEADERS = [
  "cf-connecting-ip",
  "true-client-ip",
  "x-vercel-forwarded-for",
  "x-real-ip",
  "x-forwarded-for",
] as const;

/** Prefer our normalized header once the proxy has set it. */
export const CLIENT_IP_HEADERS = [
  "x-client-ip",
  ...EDGE_CLIENT_IP_HEADERS,
] as const;

export type ClientIpHeaders =
  | Headers
  | {
      get(name: string): string | null | undefined;
    };

function stripIpv6Mapped(ip: string): string {
  return ip.replace(/^::ffff:/i, "");
}

function firstForwardedIp(value: string): string {
  return stripIpv6Mapped(value.split(",")[0]?.trim() ?? "");
}

function readHeader(headers: ClientIpHeaders, key: string): string | null {
  const value = headers.get(key);
  if (typeof value !== "string" || !value.trim()) return null;

  return value;
}

export function getClientIp(
  headers: ClientIpHeaders,
  options?: { trustNormalizedHeader?: boolean },
): {
  ip: string | null;
  header: string | null;
} {
  const headerList =
    options?.trustNormalizedHeader === false
      ? EDGE_CLIENT_IP_HEADERS
      : CLIENT_IP_HEADERS;

  for (const key of headerList) {
    const value = readHeader(headers, key);
    if (!value) continue;

    const ip = firstForwardedIp(value);
    if (ip) return { ip, header: key };
  }

  return { ip: null, header: null };
}

export function getClientIpFromNodeRequest(
  req: {
    headers: Record<string, string | string[] | undefined>;
    socket?: { remoteAddress?: string | null } | null;
  },
  options?: { trustNormalizedHeader?: boolean },
): {
  ip: string | null;
  header: string | null;
} {
  const headers = {
    get(name: string) {
      const value = req.headers[name] ?? req.headers[name.toLowerCase()];
      if (Array.isArray(value)) return value[0] ?? null;

      return value ?? null;
    },
  };

  const fromHeaders = getClientIp(headers, options);
  if (fromHeaders.ip) return fromHeaders;

  const remote = req.socket?.remoteAddress;
  if (typeof remote === "string" && remote) {
    return { ip: stripIpv6Mapped(remote), header: "socket.remoteAddress" };
  }

  return { ip: null, header: null };
}
