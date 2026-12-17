import { prospectDemoSlugSchema } from "./prospect-slug";

/** Only a single, valid label under the configured demo domain is routable. */
export function resolveDemoHostname(
  host: string,
  baseDomain: string,
): string | null {
  const hostname = host
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");

  const base = baseDomain.trim().toLowerCase().replace(/\.$/, "");
  if (!base || !hostname.endsWith(`.${base}`)) return null;

  const slug = hostname.slice(0, -(base.length + 1));
  return prospectDemoSlugSchema.safeParse(slug).success ? slug : null;
}
