import { DemoSite } from "@/components/demo-site";
import { isLocalDevelopmentHost } from "@/lib/paths";
import { getProspectsService } from "@/lib/prospects/service";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function SitePage({
  params,
}: {
  params: Promise<{ slug: string; path?: string[] }>;
}) {
  const { slug, path = [] } = await params;
  if (path.length && (path.length !== 1 || path[0] !== "book")) notFound();
  const demo = await (await getProspectsService()).getPublic(slug);
  if (!demo) notFound();
  const local = isLocalDevelopmentHost((await headers()).get("host"));
  return (
    <DemoSite
      site={JSON.parse(JSON.stringify(demo.published))}
      booking={path[0] === "book"}
      base={local ? `/${slug}` : ""}
    />
  );
}
