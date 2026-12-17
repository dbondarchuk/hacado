import { getAuth } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import { getProspectsService } from "@/lib/prospects/service";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ConsoleShell } from "./console-shell";
import { DemoManager } from "./ui";

export const dynamic = "force-dynamic";

export default async function ConsolePage() {
  const requestHeaders = await headers();
  const auth = await getAuth(requestHeaders);
  const base = consoleBasePath(requestHeaders.get("host"));
  if (!(await auth.api.getSession({ headers: requestHeaders }))) {
    redirect(`${base}/sign-in`);
  }

  const demos = await (await getProspectsService()).list();
  return (
    <ConsoleShell base={base}>
      <Breadcrumbs items={[{ title: "Prospects", link: base || "/" }]} />
      <DemoManager
        initialDemos={JSON.parse(JSON.stringify(demos))}
        base={base}
        demoBaseDomain={process.env.DEMO_BASE_DOMAIN}
        demoOrigin={process.env.DEMO_ORIGIN}
      />
    </ConsoleShell>
  );
}
