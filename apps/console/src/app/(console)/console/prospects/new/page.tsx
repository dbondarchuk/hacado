import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ConsoleShell } from "../../console-shell";
import { ProspectProfileForm } from "../../prospect-profile-form";
export const dynamic = "force-dynamic";
export const metadata = { title: "New Prospect" };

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
          { title: "Prospects", link: `${base}/prospects` },
          { title: "New prospect", link: `${base}/prospects/new` },
        ]}
      />
      <div className="mx-auto w-full">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight md:text-3xl">
          New prospect
        </h1>
        <ProspectProfileForm base={base} />
      </div>
    </ConsoleShell>
  );
}
