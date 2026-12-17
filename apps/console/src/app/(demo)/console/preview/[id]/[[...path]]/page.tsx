import { DemoSite } from "@/components/demo-site";
import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { getProspectsService } from "@/lib/prospects/service";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Preview({
  params,
}: {
  params: Promise<{ id: string; path?: string[] }>;
}) {
  const requestHeaders = await headers();
  const base = consoleBasePath(requestHeaders.get("host"));
  if (
    !(await (
      await getAuth(requestHeaders)
    ).api.getSession({ headers: requestHeaders }))
  ) {
    redirect(`${base}/sign-in`);
  }

  const { id, path = [] } = await params;
  if (path.length && (path.length !== 1 || path[0] !== "book")) notFound();
  const demo = await (await getProspectsService()).get(id);
  if (!demo?.draft) notFound();
  return (
    <DemoSite
      site={JSON.parse(JSON.stringify(demo.draft))}
      booking={path[0] === "book"}
      base={`${base}/preview/${id}`}
    />
  );
}
