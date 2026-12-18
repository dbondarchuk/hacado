import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { getProspectAssetsService } from "@/lib/prospects/assets";
import { getProspectRecordsService } from "@/lib/prospects/records";
import { getProspectsService } from "@/lib/prospects/service";
import { getProspectServicesService } from "@/lib/prospects/services";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { BusinessDetailsForm } from "../../business-details-form";
import { ConsoleShell } from "../../console-shell";
export const dynamic = "force-dynamic";

export default async function ProspectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const h = await headers();
  const base = consoleBasePath(h.get("host"));
  if (!(await (await getAuth(h)).api.getSession({ headers: h }))) {
    redirect(`${base}/sign-in`);
  }

  const { id } = await params;
  const tab = (await searchParams).tab;
  const prospect = await (await getProspectRecordsService()).get(id);
  if (!prospect) notFound();
  const demos = await (await getProspectsService()).listForProspect(id);
  const assets = await (await getProspectAssetsService()).list(id);
  const services = await (await getProspectServicesService()).list(id);
  return (
    <ConsoleShell base={base}>
      <Breadcrumbs
        items={[
          { title: "Prospects", link: `${base}/prospects` },
          { title: prospect.businessName, link: `${base}/prospects/${id}` },
        ]}
      />
      <BusinessDetailsForm
        base={base}
        prospect={JSON.parse(JSON.stringify(prospect))}
        initialAssets={JSON.parse(JSON.stringify(assets))}
        initialServices={services}
        initialDemos={JSON.parse(JSON.stringify(demos))}
        demoBaseDomain={process.env.DEMO_BASE_DOMAIN}
        demoOrigin={process.env.DEMO_ORIGIN}
        initialTab={
          tab === "files" || tab === "services" || tab === "demos"
            ? tab
            : "business"
        }
      />
    </ConsoleShell>
  );
}
