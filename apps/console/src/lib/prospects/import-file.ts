import * as ipaddr from "ipaddr.js";
import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { MAX_ASSET_SIZE } from "./assets";

/** Resolve and pin every redirect target to prevent private-network access. */
export async function importPublicFile(
  input: string,
): Promise<{ bytes: Uint8Array; name: string }> {
  return importFile(input, 0);
}

async function importFile(
  input: string,
  redirects: number,
): Promise<{ bytes: Uint8Array; name: string }> {
  const url = new URL(input);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error("Enter a public HTTP or HTTPS URL");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(hostname)
    ? [{ address: hostname, family: isIP(hostname) }]
    : await lookup(hostname, { all: true, verbatim: true });

  if (
    !addresses.length ||
    addresses.some(
      ({ address }) => ipaddr.process(address).range() !== "unicast",
    )
  ) {
    throw new Error("URL must resolve to a public address");
  }

  const address = addresses[0];
  return await new Promise((resolve, reject) => {
    const req = (url.protocol === "https:" ? httpsRequest : httpRequest)(
      {
        protocol: url.protocol,
        hostname: address.address,
        family: address.family,
        port: url.port || undefined,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers: { Host: url.host, Accept: "*/*" },
        ...(url.protocol === "https:" ? { servername: hostname } : {}),
        timeout: 10000,
      },
      (res) => {
        if (
          res.statusCode &&
          [301, 302, 303, 307, 308].includes(res.statusCode) &&
          res.headers.location
        ) {
          res.resume();
          if (redirects >= 3) {
            reject(new Error("Too many file redirects"));
            return;
          }

          let next: string;
          try {
            next = new URL(res.headers.location, url).toString();
          } catch {
            reject(new Error("Invalid file redirect"));
            return;
          }

          resolve(importFile(next, redirects + 1));
          return;
        }

        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error("File URL could not be downloaded"));

          return;
        }

        if (Number(res.headers["content-length"]) > MAX_ASSET_SIZE) {
          res.destroy();
          reject(new Error("File exceeds 10 MB"));
          return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_ASSET_SIZE) {
            res.destroy();
            reject(new Error("File exceeds 10 MB"));
          } else chunks.push(chunk);
        });

        res.on("end", () =>
          resolve({
            bytes: Buffer.concat(chunks),
            name: url.pathname.split("/").pop() || "imported-file",
          }),
        );

        res.on("error", reject);
      },
    );

    req.on("timeout", () => req.destroy(new Error("File download timed out")));
    req.on("error", reject);
    req.end();
  });
}
