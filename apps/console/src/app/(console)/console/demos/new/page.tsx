import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { getProspectRecordsService } from "@/lib/prospects/records";
import { getProspectServicesService } from "@/lib/prospects/services";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ConsoleShell } from "../../console-shell";
import { ProspectForm } from "../../prospect-form";
export const dynamic = "force-dynamic";
export const metadata = { title: "New Demo" };

export default async function NewDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ prospectId?: string }>;
}) {
  const h = await headers();
  const base = consoleBasePath(h.get("host"));
  if (!(await (await getAuth(h)).api.getSession({ headers: h }))) {
    redirect(`${base}/sign-in`);
  }

  const id = (await searchParams).prospectId;
  const prospect = id
    ? await (await getProspectRecordsService()).get(id)
    : null;

  if (!prospect || prospect.deleting) notFound();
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
          {
            title: "New demo",
            link: `${base}/demos/new?prospectId=${prospect._id}`,
          },
        ]}
      />
      <ProspectForm
        base={base}
        prospect={JSON.parse(JSON.stringify(prospect))}
        services={services}
      />
    </ConsoleShell>
  );
}
