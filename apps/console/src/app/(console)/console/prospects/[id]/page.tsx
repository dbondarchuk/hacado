import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { getProspectAssetsService } from "@/lib/prospects/assets";
import { getProspectsService } from "@/lib/prospects/service";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ConsoleShell } from "../../console-shell";
import { ProspectForm } from "../../prospect-form";
export const dynamic = "force-dynamic";

export default async function EditProspectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const h = await headers();
  const base = consoleBasePath(h.get("host"));
  if (!(await (await getAuth(h)).api.getSession({ headers: h }))) {
    redirect(`${base}/sign-in`);
  }

  const demo = await (await getProspectsService()).get((await params).id);

  if (!demo) notFound();
  const assets = await (await getProspectAssetsService()).list(demo._id);
  return (
    <ConsoleShell base={base}>
      <Breadcrumbs
        items={[
          { title: "Prospects", link: base || "/" },
          {
            title: demo.brief.businessName,
            link: `${base}/prospects/${demo._id}`,
          },
        ]}
      />
      <ProspectForm
        base={base}
        demo={JSON.parse(JSON.stringify(demo))}
        initialAssets={JSON.parse(JSON.stringify(assets))}
      />
    </ConsoleShell>
  );
}
