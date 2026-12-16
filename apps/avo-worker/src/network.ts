import { getLoggerFactory } from "@hacado/logger";
import ipaddr from "ipaddr.js";
import { lookup } from "node:dns/promises";

const blockedV4: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

const blockedV6: Array<[string, number]> = [
  ["::", 128],
  ["::1", 128],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
  ["2001:db8::", 32],
  ["2001::", 32],
  ["2002::", 16],
  ["64:ff9b::", 96],
];

export function isPublicIp(value: string): boolean {
  try {
    const parsed = ipaddr.parse(value);
    if (
      parsed.kind() === "ipv6" &&
      (parsed as ipaddr.IPv6).isIPv4MappedAddress()
    ) {
      return isPublicIp((parsed as ipaddr.IPv6).toIPv4Address().toString());
    }

    const blocked = parsed.kind() === "ipv4" ? blockedV4 : blockedV6;
    return !blocked.some(([network, bits]) =>
      parsed.match(ipaddr.parse(network), bits),
    );
  } catch {
    return false;
  }
}

export async function resolvePublicDestination(
  value: string,
  requestId?: string,
): Promise<{ url: URL; address: string }> {
  if (value.length > 2048) throw new Error("URL too long");

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid URL");
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error("Unsupported URL");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Private destination blocked");
  }

  const addresses = await lookup(hostname, { all: true, verbatim: true });
  if (
    !addresses.length ||
    addresses.some(({ address }) => !isPublicIp(address))
  ) {
    throw new Error("Private destination blocked");
  }

  const address = addresses[0]!.address;
  getLoggerFactory("AvoWorkerNetwork", undefined, { requestId })(
    "resolvePublicDestination",
  ).debug({ hostname, address }, "Resolved public inspection destination");

  return { url, address };
}

export async function validatePublicUrl(
  value: string,
  requestId?: string,
): Promise<URL> {
  return (await resolvePublicDestination(value, requestId)).url;
}
