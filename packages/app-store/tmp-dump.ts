import { AvailableApps } from "./src/apps";
const out = Object.entries(AvailableApps).map(([k, a]: any) => ({
  slug: k,
  type: a.type,
  target: a.target,
  scope: a.scope,
  subscribeTo: a.subscribeTo ?? [],
  plan: a.minimumPlanTier ?? "free",
  perm: a.requiredPermission ?? null,
  multiple: a.dontAllowMultiple ?? false,
  hidden: a.isHidden ?? false,
  display: a.displayName,
  category: a.category,
  featured: a.isFeatured ?? false,
}));

console.log(JSON.stringify(out, null, 1));
