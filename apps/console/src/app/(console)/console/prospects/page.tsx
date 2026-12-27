import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { getProspectRecordsService } from "@/lib/prospects/records";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ConsoleShell } from "../console-shell";
import { ProspectList } from "../prospect-list";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prospects" };

export default async function ProspectsPage() {
  const requestHeaders = await headers();
  const base = consoleBasePath(requestHeaders.get("host"));
  if (
    !(await (
      await getAuth(requestHeaders)
    ).api.getSession({ headers: requestHeaders }))
  ) {
    redirect(`${base}/sign-in`);
  }

  const prospects = await (await getProspectRecordsService()).list();
  return (
    <ConsoleShell base={base}>
      <Breadcrumbs
        items={[{ title: "Prospects", link: `${base}/prospects` }]}
      />
      <ProspectList
        base={base}
        prospects={JSON.parse(JSON.stringify(prospects))}
      />
    </ConsoleShell>
  );
}
