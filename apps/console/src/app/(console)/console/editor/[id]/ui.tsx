"use client";
import { DemoBookingProvider } from "@/components/demo-booking-provider";
import { prospectBrandStyles, prospectFontsUrl } from "@/lib/brand-styling";
import {
  countDemoBookingBlocks,
  ensureDemoBookingBlock,
  fixDemoPrimaryTextColors,
} from "@/lib/demo-document";
import type { ProspectDemoSite } from "@/lib/types";
import type { TEditorConfiguration } from "@hacado/builder/editor-types";
import { PageBuilder } from "@hacado/page-builder";
import { Button } from "@hacado/ui/button";
import { toast } from "@hacado/ui/sonner";
import Link from "next/link";
import { useState } from "react";
import { CookiesProvider } from "react-cookie";

export function DemoEditor({
  id,
  draft,
  initialRevision,
  base,
}: {
  id: string;
  draft: ProspectDemoSite;
  initialRevision: number;
  base: string;
}) {
  const [site, setSite] = useState(() => ({
    ...draft,
    home: fixDemoPrimaryTextColors(draft.home),
    booking: ensureDemoBookingBlock(fixDemoPrimaryTextColors(draft.booking)),
  }));

  const [page, setPage] = useState<"home" | "booking">("home");
  const [revision, setRevision] = useState(initialRevision);
  const [saving, setSaving] = useState(false);
  const fontsUrl = prospectFontsUrl(site.brief);
  const brandStyles = prospectBrandStyles(site.brief);
  // The builder copies stylesheets into its viewport iframe, whose content lives in #root.
  const viewportStyles = Object.entries(brandStyles)
    .map(([name, value]) => `${name}: ${value};`)
    .join("\n");

  async function save() {
    if (countDemoBookingBlocks(site.booking) !== 1) {
      toast.error(
        "The booking page must contain exactly one modern booking form.",
      );

      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${base}/api/demos/${id}/draft`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...site, revision }),
      });

      if (response.ok) {
        setRevision(revision + 1);
        toast.success("Draft saved.");
      } else {
        toast.error(
          response.status === 409
            ? "This demo changed elsewhere. Reload before saving."
            : "Could not save draft.",
        );
      }
    } catch {
      toast.error("Could not save draft.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-8rem)] min-h-[500px] flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline">
          <Link href={base || "/"}>Prospects</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`${base}/preview/${id}`}>Preview</Link>
        </Button>
        <Button
          variant={page === "home" ? "default" : "outline"}
          onClick={() => setPage("home")}
        >
          Home
        </Button>
        <Button
          variant={page === "booking" ? "default" : "outline"}
          onClick={() => setPage("booking")}
        >
          Booking
        </Button>
        <Button onClick={save} disabled={saving}>
          Save draft
        </Button>
      </div>
      <div style={{ ...brandStyles, flex: 1, minHeight: 0 }}>
        {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}
        <style>{`body > #root { ${viewportStyles} }`}</style>
        <CookiesProvider>
          <DemoBookingProvider brief={site.brief}>
            <PageBuilder
              key={page}
              type="page"
              value={site[page] as TEditorConfiguration}
              onChange={(document) =>
                setSite((current) => ({ ...current, [page]: document }))
              }
              args={{
                general: {
                  name: site.brief.businessName,
                  email: site.brief.email || "",
                  phone: site.brief.phone || "",
                },
              }}
            />
          </DemoBookingProvider>
        </CookiesProvider>
      </div>
    </div>
  );
}
