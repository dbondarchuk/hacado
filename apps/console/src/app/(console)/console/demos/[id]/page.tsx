import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { getProspectRecordsService } from "@/lib/prospects/records";
import { getProspectsService } from "@/lib/prospects/service";
import { getProspectServicesService } from "@/lib/prospects/services";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ConsoleShell } from "../../console-shell";
import { ProspectForm } from "../../prospect-form";
export const dynamic = "force-dynamic";
export const metadata = { title: "Edit Demo" };

export default async function EditDemoPage({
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
  const prospect = await (
    await getProspectRecordsService()
  ).get(demo.prospectId);

  if (!prospect) notFound();
  const services = await (
    await getProspectServicesService()
  ).list(prospect._id);

  return (
    <ConsoleShell base={base}>
      <Breadcrumbs
        items={[
          { title: "Prospects", link: `${base}/prospects` },
          {
            title: prospect.businessName,
            link: `${base}/prospects/${prospect._id}`,
          },
          { title: "Edit demo", link: `${base}/demos/${demo._id}` },
        ]}
      />
      <ProspectForm
        base={base}
        prospect={JSON.parse(JSON.stringify(prospect))}
        demo={JSON.parse(JSON.stringify(demo))}
        services={services}
      />
    </ConsoleShell>
  );
}
