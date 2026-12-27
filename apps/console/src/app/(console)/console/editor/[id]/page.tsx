import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { getProspectsService } from "@/lib/prospects/service";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ConsoleShell } from "../../console-shell";
import { DemoEditor } from "./ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Demo Editor" };

export default async function EditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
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

  const { id } = await params;
  const demo = await (await getProspectsService()).get(id);
  if (!demo?.draft) notFound();
  return (
    <ConsoleShell base={base}>
      <Breadcrumbs
        items={[
          { title: "Prospects", link: `${base}/prospects` },
          {
            title: demo.draft.prospect.businessName,
            link: `${base}/prospects/${demo.prospectId}`,
          },
          { title: "Edit pages", link: `${base}/editor/${id}` },
        ]}
      />
      <DemoEditor
        id={id}
        draft={JSON.parse(JSON.stringify(demo.draft))}
        initialRevision={demo.revision}
        base={base}
      />
    </ConsoleShell>
  );
}
