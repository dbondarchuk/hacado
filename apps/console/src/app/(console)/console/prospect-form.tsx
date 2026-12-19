"use client";
import type {
  Prospect,
  ProspectDemo,
  ProspectDemoSettings,
  ProspectService,
} from "@/lib/types";
import { currencyOptions, type Currency } from "@hacado/types/utils";
import { Button } from "@hacado/ui/button";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toast } from "@hacado/ui/sonner";
import { Textarea } from "@hacado/ui/textarea";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { BrandStylesEditor, type ColorDraft } from "./brand-styles-editor";

export function ProspectForm({
  base,
  prospect,
  demo,
  services,
}: {
  base: string;
  prospect: Prospect;
  demo?: ProspectDemo;
  services: ProspectService[];
}) {
  const router = useRouter();
  const [settings, setSettings] = useState<ProspectDemoSettings>(
    demo?.settings ?? {},
  );

  const [slug, setSlug] = useState(
    demo?.slug ??
      prospect.businessName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 63),
  );

  const [saving, setSaving] = useState(false);
  const [colorRows, setColorRows] = useState<ColorDraft[]>(() => {
    const colors = [...(settings.styling?.colors ?? [])];
    return colors.map((c, id) => ({ ...c, id }));
  });

  const nextColor = useRef(colorRows.length);
  const [fonts, setFonts] = useState<
    NonNullable<NonNullable<ProspectDemoSettings["styling"]>["fonts"]>
  >(settings.styling?.fonts ?? {});

  const update = (value: Partial<ProspectDemoSettings>) =>
    setSettings((current) => ({ ...current, ...value }));

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      colorRows.some(
        (row) =>
          !row.type || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(row.value),
      ) ||
      new Set(colorRows.map((row) => row.type)).size !== colorRows.length
    ) {
      toast.error(
        "Choose a valid, unique type and hex color for each override.",
      );

      return;
    }

    if (!demo && (!prospect.industry || !services.length)) {
      toast.error(
        "Add an industry and at least one service to the prospect first.",
      );

      return;
    }

    setSaving(true);
    try {
      const colors = colorRows.map(({ type, value }) => ({
        type: type!,
        value,
      }));

      const updated = { ...settings, styling: { colors, fonts } };
      const response = await fetch(
        demo
          ? `${base}/api/demos/${demo._id}`
          : `${base}/api/prospects/${prospect._id}/demos`,
        {
          method: demo ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            demo
              ? {
                  styling: updated.styling,
                  demoPayment: updated.demoPayment,
                  instructions: updated.instructions,
                }
              : {
                  slug,
                  settings: {
                    styling: updated.styling,
                    demoPayment: updated.demoPayment,
                    instructions: updated.instructions,
                  },
                },
          ),
        },
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save demo.");

      toast.success(demo ? "Demo saved." : "Demo created.");
      router.push(`${base}/prospects/${prospect._id}?activeTab=demos`);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save demo.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          {demo ? "Edit demo" : "New demo"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Configure this demo for {prospect.businessName}. Business details and
          files are shared across its demos.
        </p>
      </div>
      {!prospect.industry || !services.length ? (
        <p className="mb-5 text-sm text-muted-foreground">
          Add an industry and at least one service in the prospect's business
          details before creating a demo.
        </p>
      ) : null}
      <form onSubmit={save} className="space-y-6">
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-semibold">Demo address</h2>
          <div className="mt-5 space-y-2">
            <Label htmlFor="slug">Demo subdomain</Label>
            <Input
              id="slug"
              required
              maxLength={63}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              disabled={!!demo}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Lowercase letters, numbers and hyphens.
            </p>
          </div>
        </section>
        <BrandStylesEditor
          colorRows={colorRows}
          onColorsChange={setColorRows}
          fonts={fonts}
          onFontsChange={setFonts}
          nextColorId={() => nextColor.current++}
        />
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-semibold">Demo payments</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Show a simulated payment for priced services. No payment will be
            taken.
          </p>
          <div className="mt-5 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="demo-payment-mode">Payment</Label>
              <Select
                value={settings.demoPayment?.mode ?? "off"}
                onValueChange={(mode) => {
                  const currency = settings.demoPayment?.currency ?? "USD";
                  update({
                    demoPayment:
                      mode === "full"
                        ? { mode, currency }
                        : mode === "percentage"
                          ? { mode, currency, amount: 25 }
                          : mode === "fixed"
                            ? { mode, currency, amount: 20 }
                            : undefined,
                  });
                }}
              >
                <SelectTrigger id="demo-payment-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="off">Off</SelectItem>
                  <SelectItem value="full">Full payment</SelectItem>
                  <SelectItem value="percentage">Percentage deposit</SelectItem>
                  <SelectItem value="fixed">Fixed deposit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {settings.demoPayment && (
              <div className="min-w-0 space-y-2">
                <Label htmlFor="demo-payment-currency">Currency</Label>
                <Select
                  value={settings.demoPayment.currency}
                  onValueChange={(currency) =>
                    update({
                      demoPayment: {
                        ...settings.demoPayment!,
                        currency: currency as Currency,
                      },
                    })
                  }
                >
                  <SelectTrigger id="demo-payment-currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {currencyOptions.map((currency) => (
                      <SelectItem value={currency} key={currency}>
                        {currency}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {settings.demoPayment && settings.demoPayment.mode !== "full" && (
              <div className="min-w-0 space-y-2">
                <Label htmlFor="demo-payment-amount">
                  {settings.demoPayment.mode === "percentage"
                    ? "Deposit percentage"
                    : "Deposit amount"}
                </Label>
                <Input
                  id="demo-payment-amount"
                  type="number"
                  required
                  min="0.01"
                  max={
                    settings.demoPayment.mode === "percentage" ? 100 : 1000000
                  }
                  step="any"
                  value={settings.demoPayment.amount || ""}
                  onChange={(event) => {
                    if (
                      settings.demoPayment &&
                      settings.demoPayment.mode !== "full"
                    ) {
                      update({
                        demoPayment: {
                          ...settings.demoPayment,
                          amount: Number(event.target.value),
                        },
                      });
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  {settings.demoPayment.mode === "fixed"
                    ? "The deposit is capped at the service price."
                    : "Enter a percentage up to 100."}
                </p>
              </div>
            )}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Services without a price skip the payment step.
          </p>
        </section>
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-semibold">Design instructions</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Give the AI any additional direction for this prospect.
          </p>
          <Textarea
            className="mt-5 min-h-28"
            maxLength={10000}
            value={settings.instructions ?? ""}
            onChange={(e) => update({ instructions: e.target.value })}
            placeholder="For example: a calm, modern feel with warm natural tones."
          />
        </section>

        <div className="flex justify-end gap-3 pb-8">
          <Button asChild variant="outline">
            <Link href={`${base}/prospects/${prospect._id}?activeTab=demos`}>
              Cancel
            </Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : demo ? "Save changes" : "Create demo"}
          </Button>
        </div>
      </form>
    </div>
  );
}
