import { docsNavbar, docsNextThemes } from "@/components/docs-navbar";
import { SidebarScroll } from "@/components/sidebar-scroll";
import { Footer, Layout } from "nextra-theme-docs";
import { getPageMap } from "nextra/page-map";
import type { ReactNode } from "react";

const footer = (
  <Footer>
    <div className="docs-footer">
      <nav className="docs-footer-links" aria-label="Footer">
        <a href="/docs/getting-started/introduction">Introduction</a>
        <a href="/docs/first-steps">First steps</a>
        <a href="/docs/settings">Settings</a>
        <a href="/docs/how-to-guides/domains/connect-your-own-domain">
          Your domain
        </a>
        <a href="/docs/apps/overview">Apps</a>
        <a href="https://hacado.com">Hacado</a>
      </nav>
      <p>Copyright © {new Date().getFullYear()} Hacado.</p>
    </div>
  </Footer>
);

export default async function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <Layout
      navbar={docsNavbar}
      pageMap={await getPageMap("/docs")}
      footer={footer}
      editLink={null}
      feedback={{ content: null }}
      sidebar={{ defaultOpen: true }}
      nextThemes={docsNextThemes}
    >
      <SidebarScroll />
      {children}
    </Layout>
  );
}
