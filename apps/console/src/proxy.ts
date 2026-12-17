import { NextRequest, NextResponse } from "next/server";
import { resolveDemoHostname } from "./lib/hostname";
import { isLocalDevelopmentHost } from "./lib/paths";
import { prospectDemoSlugSchema } from "./lib/prospect-slug";

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  // Next's internal request URL can contain the listen address, not the public host.
  const host = (request.headers.get("host") || "")
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");

  if (
    url.pathname.startsWith("/_next/") ||
    url.pathname === "/health" ||
    url.pathname === "/flags.png" ||
    url.pathname === "/flags@2x.png"
  ) {
    return NextResponse.next();
  }

  if (isLocalDevelopmentHost(host)) {
    if (url.pathname.startsWith("/fonts/preview/")) {
      url.pathname = `/console${url.pathname}`;
      return NextResponse.rewrite(url);
    }

    if (url.pathname === "/") {
      url.pathname = "/console";
      return NextResponse.redirect(url);
    }

    if (url.pathname === "/console" || url.pathname.startsWith("/console/")) {
      return NextResponse.next();
    }

    if (
      url.pathname === "/demo-sites" ||
      url.pathname.startsWith("/demo-sites/")
    ) {
      return new NextResponse("Not found", { status: 404 });
    }

    const [slug, ...rest] = url.pathname.slice(1).split("/");
    if (!prospectDemoSlugSchema.safeParse(slug).success) {
      return new NextResponse("Not found", { status: 404 });
    }

    url.pathname = `/demo-sites/${slug}${rest.length ? `/${rest.join("/")}` : ""}`;
    return NextResponse.rewrite(url);
  }

  const domain = process.env.DEMO_BASE_DOMAIN?.toLowerCase().replace(/\.$/, "");
  if (!domain) {
    if (url.pathname === "/") return new NextResponse("ok");

    return new NextResponse("Demo domain is not configured", { status: 503 });
  }

  if (
    url.pathname.startsWith("/demo-sites") ||
    url.pathname.startsWith("/console")
  ) {
    return new NextResponse("Not found", { status: 404 });
  }

  let consoleHost = `console.${domain}`;
  if (process.env.CONSOLE_ORIGIN?.trim()) {
    try {
      const origin = new URL(process.env.CONSOLE_ORIGIN);
      if (origin.protocol !== "http:" && origin.protocol !== "https:") {
        throw new Error("Invalid console origin");
      }

      consoleHost = origin.hostname.toLowerCase().replace(/\.$/, "");
    } catch {
      return new NextResponse("Console origin is not configured correctly", {
        status: 503,
      });
    }
  }

  if (host === consoleHost) {
    url.pathname = `/console${url.pathname === "/" ? "" : url.pathname}`;
    return NextResponse.rewrite(url);
  }

  if (host === domain && url.pathname === "/") {
    return new NextResponse("ok", {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const slug = resolveDemoHostname(host, domain);
  if (!slug) {
    if (url.pathname === "/") return new NextResponse("ok");

    return new NextResponse("Not found", { status: 404 });
  }

  url.pathname = `/demo-sites/${slug}${url.pathname === "/" ? "" : url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
