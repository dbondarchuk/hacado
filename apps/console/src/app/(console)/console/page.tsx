import { consoleBasePath } from "@/lib/paths";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function ConsolePage() {
  const base = consoleBasePath((await headers()).get("host"));
  redirect(`${base}/prospects`);
}
