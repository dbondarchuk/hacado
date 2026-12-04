import type { Metadata } from "next";
import { docsNavbar, docsNextThemes } from "@/components/docs-navbar";
import { HomePage } from "@/components/home-page";
import { Layout } from "nextra-theme-docs";
import { getPageMap } from "nextra/page-map";

export const metadata: Metadata = {
  title: "Hacado Docs",
  description:
    "Hacado is an all-in-one appointment booking platform. Start with the guides to set up your workspace and take your first booking.",
};

export default async function Page() {
  return (
    <Layout
      navbar={docsNavbar}
      pageMap={await getPageMap("/docs")}
      nextThemes={docsNextThemes}
      editLink={null}
      feedback={{ content: null }}
    >
      <HomePage />
    </Layout>
  );
}
