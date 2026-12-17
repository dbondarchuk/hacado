import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ConsoleShell } from "../../console-shell";
import { ProspectForm } from "../../prospect-form";
export const dynamic = "force-dynamic";

export default async function NewProspectPage() {
  const h = await headers();
  const base = consoleBasePath(h.get("host"));
  if (!(await (await getAuth(h)).api.getSession({ headers: h }))) {
    redirect(`${base}/sign-in`);
  }

  return (
    <ConsoleShell base={base}>
      <Breadcrumbs
        items={[
          { title: "Prospects", link: base || "/" },
          { title: "New prospect", link: `${base}/prospects/new` },
        ]}
      />
      <ProspectForm base={base} />
    </ConsoleShell>
  );
}
