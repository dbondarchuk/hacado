"use client";
import { prospectBrandStyles, prospectFontsUrl } from "@/lib/brand-styling";
import { demoFooter, demoHeader } from "@/lib/demo-chrome";
import {
  cleanDemoDocument,
  fixDemoPrimaryTextColors,
} from "@/lib/demo-document";
import { demoContext, type ProspectDemoSite } from "@/lib/types";
import { Header, PageReader } from "@hacado/page-builder/reader";
import { formatPostalAddress } from "@hacado/types/utils";
import { Link } from "@hacado/ui/link";
import { DemoBookingProvider } from "./demo-booking-provider";

export function DemoSite({
  site,
  booking,
  base = "",
}: {
  site: ProspectDemoSite;
  booking: boolean;
  base?: string;
}) {
  const brief = demoContext(site.prospect, site.settings);
  const fontsUrl = prospectFontsUrl(brief);

  return (
    <div
      className="demo-site"
      style={
        {
          ...prospectBrandStyles(brief, true),
          background: "hsl(var(--value-background-color))",
          color: "hsl(var(--value-foreground-color))",
          fontFamily: "var(--font-primary-value)",
          minHeight: "100vh",
        } as React.CSSProperties
      }
    >
      {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}
      <div
        style={{
          textAlign: "center",
          padding: ".5rem",
          background: "#e8f3eb",
          color: "#15221c",
          fontSize: ".85rem",
        }}
      >
        Demonstration site ·{" "}
        <Link
          href="https://hacado.com"
          target="_blank"
          className="text-primary"
          variant="underline"
        >
          Claim your site
        </Link>
      </div>
      <Header
        name={brief.businessName}
        logo={brief.logoUrl || undefined}
        homeHref={base || "/"}
        config={demoHeader(base, !!brief.logoUrl)}
      />
      <DemoBookingProvider brief={brief}>
        <main>
          <PageReader
            document={
              booking
                ? fixDemoPrimaryTextColors(
                    cleanDemoDocument(site.booking, base),
                  )
                : fixDemoPrimaryTextColors(cleanDemoDocument(site.home, base))
            }
            args={{
              general: {
                name: brief.businessName,
                email: brief.email || "",
                phone: brief.phone || "",
                address: brief.address
                  ? formatPostalAddress(brief.address)
                  : "",
              },
            }}
            isEditor
          />
        </main>
      </DemoBookingProvider>
      <footer className="border-t border-border">
        <PageReader
          document={demoFooter(brief)}
          args={{ general: brief }}
          isEditor
        />
      </footer>
    </div>
  );
}
