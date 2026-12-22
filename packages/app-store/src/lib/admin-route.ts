export type AppAdminRoute = {
  method: string;
  path: string;
};

/** Matches a route against already-decoded catch-all segments. */
export function matchAppAdminRoute<T extends AppAdminRoute>(
  routes: readonly T[],
  slug: readonly string[],
  method: string,
): { route: T; params: Record<string, string> } | undefined {
  let best:
    | { route: T; params: Record<string, string>; staticCount: number }
    | undefined;

  let ambiguous = false;

  for (const route of routes) {
    if (route.method !== method) continue;

    const segments = route.path.split("/");
    if (segments.length !== slug.length) continue;

    const params: Record<string, string> = {};
    let staticCount = 0;
    let matched = true;
    for (let index = 0; index < segments.length; index++) {
      const expected = segments[index];
      const actual = slug[index];
      if (expected.startsWith(":")) {
        if (!actual) {
          matched = false;
          break;
        }

        params[expected.slice(1)] = actual;
      } else if (expected === actual) {
        staticCount++;
      } else {
        matched = false;
        break;
      }
    }

    if (matched) {
      if (best && staticCount === best.staticCount) {
        ambiguous = true;
      } else if (!best || staticCount > best.staticCount) {
        best = { route, params, staticCount };
        ambiguous = false;
      }
    }
  }

  if (ambiguous) throw new Error("Ambiguous app admin route");

  return best && { route: best.route, params: best.params };
}
