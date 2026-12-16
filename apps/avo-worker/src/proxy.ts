import { getLoggerFactory } from "@hacado/logger";
import {
  createServer,
  request as httpRequest,
  type IncomingHttpHeaders,
} from "node:http";
import { connect as netConnect, type Socket } from "node:net";
import { resolvePublicDestination } from "./network";

export function proxyRequestId(
  headers: IncomingHttpHeaders,
): string | undefined {
  const value = headers["proxy-authorization"];
  if (typeof value !== "string" || !value.startsWith("Basic ")) {
    return undefined;
  }

  const id = Buffer.from(value.slice(6), "base64")
    .toString("utf8")
    .split(":")[0];

  return id && /^[a-zA-Z0-9-]{1,100}$/.test(id) ? id : undefined;
}

export function createAvoProxy() {
  const sockets = new Set<Socket>();
  const server = createServer(async (incoming, outgoing) => {
    const requestId = proxyRequestId(incoming.headers);
    if (!requestId) {
      outgoing
        .writeHead(407, {
          "proxy-authenticate": 'Basic realm="Avo inspection"',
        })
        .end();

      return;
    }

    const logger = getLoggerFactory("AvoEgressProxy", undefined, { requestId })(
      "request",
    );

    logger.debug({ event: "function.enter" }, "Proxy request entered");
    try {
      const { url, address } = await resolvePublicDestination(
        incoming.url || "",
        requestId,
      );

      if (url.protocol !== "http:" || (url.port && url.port !== "80")) {
        throw new Error("Unsupported proxy destination");
      }

      logger.debug({ host: url.hostname }, "Allowed HTTP proxy request");
      const headers = { ...incoming.headers, host: url.host };
      delete headers["proxy-authorization"];
      const upstream = httpRequest(
        {
          hostname: address,
          family: address.includes(":") ? 6 : 4,
          port: 80,
          path: `${url.pathname}${url.search}`,
          method: incoming.method,
          headers,
          timeout: 25000,
        },
        (response) => {
          logger.debug(
            { event: "function.return", status: response.statusCode },
            "Proxy response received",
          );

          outgoing.writeHead(response.statusCode || 502, response.headers);
          response.pipe(outgoing);
        },
      );

      upstream.on("error", (error) => {
        logger.warn(
          { err: error, host: url.hostname },
          "Proxy upstream failed",
        );

        if (!outgoing.headersSent) outgoing.writeHead(502);
        outgoing.end();
      });

      upstream.on("timeout", () =>
        upstream.destroy(new Error("Proxy upstream timed out")),
      );

      outgoing.on("close", () => upstream.destroy());

      incoming.pipe(upstream);
    } catch (error) {
      logger.warn({ err: error }, "Blocked proxy request");
      outgoing.writeHead(403).end();
    }
  });

  server.on("connect", async (request, client, head) => {
    const requestId = proxyRequestId(request.headers);
    if (!requestId) {
      client.end(
        'HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="Avo inspection"\r\n\r\n',
      );

      return;
    }

    const logger = getLoggerFactory("AvoEgressProxy", undefined, { requestId })(
      "connect",
    );

    logger.debug({ event: "function.enter" }, "Proxy tunnel entered");
    try {
      const target = request.url || "";
      const { url, address } = await resolvePublicDestination(
        `https://${target}`,
        requestId,
      );

      if (url.port && url.port !== "443") {
        throw new Error("Unsupported proxy port");
      }

      logger.debug({ host: url.hostname }, "Allowed HTTPS proxy tunnel");
      const upstream = netConnect({
        host: address,
        port: 443,
        family: address.includes(":") ? 6 : 4,
        timeout: 25000,
      });

      upstream.once("connect", () => {
        logger.debug({ event: "function.return" }, "Proxy tunnel connected");
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        if (head.length) upstream.write(head);
        client.pipe(upstream);
        upstream.pipe(client);
      });

      upstream.on("error", (error) => {
        logger.warn({ err: error, host: url.hostname }, "Proxy tunnel failed");
        client.destroy();
      });

      client.on("error", () => upstream.destroy());
      client.on("close", () => upstream.destroy());
      upstream.on("timeout", () => {
        upstream.destroy();
        client.destroy();
      });
    } catch (error) {
      logger.warn({ err: error }, "Blocked proxy tunnel");
      client.end("HTTP/1.1 403 Forbidden\r\n\r\n");
    }
  });

  server.on("upgrade", (_request, socket) => socket.destroy());
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
  });

  return {
    server,
    close: () => {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}
