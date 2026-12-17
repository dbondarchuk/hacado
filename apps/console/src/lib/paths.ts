/** Local path routing is available only to the development server. */
export function isLocalDevelopmentHost(
  host: string | null | undefined,
  environment = process.env.NODE_ENV,
): boolean {
  const hostname = (host || "")
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");

  return (
    environment === "development" &&
    (hostname === "localhost" || hostname === "127.0.0.1")
  );
}

export function consoleBasePath(host: string | null | undefined): string {
  return isLocalDevelopmentHost(host) ? "/console" : "";
}

export function demoUrl(
  origin: string,
  slug: string,
  baseDomain?: string,
  demoOrigin?: string,
): string {
  const current = new URL(origin);
  if (isLocalDevelopmentHost(current.hostname)) {
    const url = current;
    url.pathname = `/${slug}`;
    return url.toString();
  }

  const url = new URL(demoOrigin || origin);
  url.hostname = `${slug}.${(baseDomain || current.hostname.replace(/^console\./, "")).trim().toLowerCase().replace(/\.$/, "")}`;
  url.pathname = "/";
  url.search = "";
  url.hash = "";
  return url.toString();
}
