"use client";

import {
  prospectBusinessSchema,
  prospectStatusLabels,
  prospectStatusSchema,
  type ProspectInput,
} from "@/lib/types";
import { useI18n } from "@hacado/i18n/client";
import {
  businessIndustryDefinitions,
  countryOptions,
  zBusinessIndustry,
  type Country,
} from "@hacado/types/utils";
import { Button } from "@hacado/ui/button";
import { Combobox } from "@hacado/ui/combobox";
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
import { LocalFilePreview } from "./local-file-preview";

export function ProspectProfileForm({ base }: { base: string }) {
  const router = useRouter();
  const t = useI18n("ui");
  const [value, setValue] = useState<ProspectInput>({
    businessName: "",
    email: "",
    phone: "",
    current_booking_method: "",
    google_maps_url: "",
    instagram_url: "",
    website_url: "",
    booking_url: "",
  });

  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  const logoInput = useRef<HTMLInputElement>(null);
  const industries = businessIndustryDefinitions.map((industry) => ({
    label: t(`industry.${industry.id}`),
    value: industry.id,
    category: t(`industry.category.${industry.category}`),
  }));

  const update = (patch: Partial<ProspectInput>) =>
    setValue((current) => ({ ...current, ...patch }));

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(`${base}/api/prospects`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(prospectBusinessSchema.parse(value)),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Could not save prospect.");
      }

      if (logoFile || logoUrl) {
        try {
          const payload = logoFile ? new FormData() : null;
          if (payload && logoFile) {
            payload.set("kind", "logo");
            payload.set("file", logoFile);
          }

          const uploaded = await fetch(
            `${base}/api/prospects/${result._id}/assets`,
            {
              method: "POST",
              ...(payload
                ? { body: payload }
                : {
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ kind: "logo", url: logoUrl }),
                  }),
            },
          );

          if (!uploaded.ok) {
            const data = await uploaded.json().catch(() => ({}));
            throw new Error(data.error || "Could not upload logo.");
          }
        } catch (error) {
          toast.error(
            `Prospect created, but ${error instanceof Error ? error.message : "the logo could not be uploaded."}`,
          );

          router.push(`${base}/prospects/${result._id}`);
          router.refresh();
          return;
        }
      }

      toast.success("Prospect created.");
      router.push(`${base}/prospects/${result._id}`);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save prospect.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <ProspectProfileFields
        value={value}
        update={update}
        showOutreach={false}
        industry={
          <div className="space-y-2">
            <Label htmlFor="prospect-industry">Industry</Label>
            <Combobox
              id="prospect-industry"
              aria-label="Industry"
              useCategories
              values={industries}
              value={value.industry ?? ""}
              onItemSelect={(industry) =>
                update({ industry: zBusinessIndustry.parse(industry) })
              }
              placeholder="Choose an industry"
              searchLabel="Search industries"
            />
          </div>
        }
      >
        <div className="space-y-2 sm:col-span-2">
          <Label>Address</Label>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["streetAddress", "Street address", 256],
                ["addressLine2", "Suite or unit", 128],
                ["addressLocality", "City", 128],
                ["addressRegion", "State or province", 128],
                ["postalCode", "Postal code", 32],
              ] as const
            ).map(([key, label, maxLength]) => (
              <div className="space-y-2" key={key}>
                <Label htmlFor={`create-address-${key}`}>{label}</Label>
                <Input
                  id={`create-address-${key}`}
                  maxLength={maxLength}
                  value={value.address?.[key] ?? ""}
                  onChange={(event) =>
                    update({
                      address: { ...value.address, [key]: event.target.value },
                    })
                  }
                />
              </div>
            ))}
            <div className="space-y-2">
              <Label htmlFor="create-address-country">Country</Label>
              <Select
                value={value.address?.addressCountry ?? ""}
                onValueChange={(country) =>
                  update({
                    address: {
                      ...value.address,
                      addressCountry: country as Country,
                    },
                  })
                }
              >
                <SelectTrigger id="create-address-country">
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {countryOptions.map((country) => (
                    <SelectItem key={country} value={country}>
                      {country}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="create-logo">Logo (optional)</Label>
          <Input
            id="create-logo"
            ref={logoInput}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(event) => {
              setLogoFile(event.target.files?.[0] ?? null);
              setLogoUrl("");
            }}
          />
          {logoFile && (
            <LocalFilePreview
              file={logoFile}
              onRemove={() => {
                setLogoFile(null);
                if (logoInput.current) logoInput.current.value = "";
              }}
            />
          )}
          <Label
            htmlFor="create-logo-url"
            className="text-xs text-muted-foreground"
          >
            Or import a logo from a URL
          </Label>
          <Input
            id="create-logo-url"
            type="url"
            value={logoUrl}
            onChange={(event) => {
              setLogoUrl(event.target.value);
              setLogoFile(null);
              if (logoInput.current) logoInput.current.value = "";
            }}
            placeholder="https://..."
          />
        </div>
      </ProspectProfileFields>
      <>
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-semibold">About the business</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {(
              [
                ["businessDescription", "Business description", 3000],
                ["targetAudience", "Audience", 1000],
                ["specialties", "Specialties", 1500],
                ["locationDetails", "Location details", 1000],
                ["brandPersonality", "Brand personality", 1000],
                ["testimonials", "Testimonials", 4000],
              ] as const
            ).map(([key, label, maxLength]) => (
              <div className="space-y-2" key={key}>
                <Label htmlFor={`create-${key}`}>{label}</Label>
                <Textarea
                  id={`create-${key}`}
                  maxLength={maxLength}
                  value={value[key] ?? ""}
                  onChange={(event) => update({ [key]: event.target.value })}
                />
              </div>
            ))}
          </div>
        </section>
      </>
      <div className="flex justify-end gap-3">
        <Button asChild variant="outline">
          <Link href={`${base}/prospects`}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Creating..." : "Create prospect"}
        </Button>
      </div>
    </form>
  );
}

export function ProspectProfileFields({
  value,
  update,
  industry,
  children,
  showOutreach = true,
  messageEditor,
}: {
  value: ProspectInput;
  update: (patch: Partial<ProspectInput>) => void;
  industry?: React.ReactNode;
  children?: React.ReactNode;
  showOutreach?: boolean;
  messageEditor?: React.ReactNode;
}) {
  return (
    <>
      <section className="rounded-xl border bg-card p-5 md:p-6">
        <h2 className="font-semibold">Business details</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Information about the prospective client.
        </p>
        <div className="mt-5 grid min-w-0 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="prospect-name">Business name</Label>
            <Input
              id="prospect-name"
              required
              maxLength={160}
              value={value.businessName}
              onChange={(event) => update({ businessName: event.target.value })}
            />
          </div>
          {industry}
          <div className="space-y-2">
            <Label htmlFor="prospect-email">Email</Label>
            <Input
              id="prospect-email"
              type="email"
              value={value.email ?? ""}
              onChange={(event) => update({ email: event.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="prospect-phone">Phone</Label>
            <Input
              id="prospect-phone"
              maxLength={80}
              value={value.phone ?? ""}
              onChange={(event) => update({ phone: event.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="prospect-rating">Rating</Label>
            <Input
              id="prospect-rating"
              type="number"
              min={0}
              max={5}
              step="0.1"
              value={value.rating ?? ""}
              onChange={(event) =>
                update({
                  rating:
                    event.target.value === ""
                      ? undefined
                      : Number(event.target.value),
                })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="prospect-maps">Google Maps URL</Label>
            <Input
              id="prospect-maps"
              type="url"
              pattern="https?://.+"
              maxLength={2048}
              value={value.google_maps_url ?? ""}
              onChange={(event) =>
                update({ google_maps_url: event.target.value })
              }
            />
          </div>
          {(
            [
              ["instagram_url", "Instagram page"],
              ["website_url", "Existing website"],
              ["booking_url", "Existing booking link"],
            ] as const
          ).map(([key, label]) => (
            <div className="space-y-2" key={key}>
              <Label htmlFor={`prospect-${key}`}>{label}</Label>
              <Input
                id={`prospect-${key}`}
                type="url"
                pattern="https?://.+"
                maxLength={2048}
                value={value[key] ?? ""}
                onChange={(event) => update({ [key]: event.target.value })}
              />
            </div>
          ))}
          <div className="space-y-2">
            <Label htmlFor="prospect-booking-method">
              Current booking method
            </Label>
            <Input
              id="prospect-booking-method"
              maxLength={500}
              value={value.current_booking_method ?? ""}
              onChange={(event) =>
                update({ current_booking_method: event.target.value })
              }
              placeholder="e.g. Instagram DMs"
            />
          </div>
          {children}
        </div>
      </section>
      {showOutreach && (
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-semibold">Outreach</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Private notes and the initial message for your team.
          </p>
          <div className="mt-5 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prospect-status">Status</Label>
              <Select
                value={value.status ?? "discovered"}
                onValueChange={(status) =>
                  update({ status: prospectStatusSchema.parse(status) })
                }
              >
                <SelectTrigger id="prospect-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {prospectStatusSchema.options.map((status) => (
                    <SelectItem key={status} value={status}>
                      {prospectStatusLabels[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="prospect-opener">Opener variant</Label>
              <Input
                id="prospect-opener"
                maxLength={500}
                value={value.opener_variant ?? ""}
                onChange={(event) =>
                  update({ opener_variant: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prospect-message">Initial outreach message</Label>
              {messageEditor ?? (
                <Textarea
                  id="prospect-message"
                  className="min-h-28"
                  maxLength={10000}
                  value={value.message ?? ""}
                  onChange={(event) => update({ message: event.target.value })}
                />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="prospect-notes">Notes</Label>
              <Textarea
                id="prospect-notes"
                className="min-h-28"
                maxLength={10000}
                value={value.notes ?? ""}
                onChange={(event) => update({ notes: event.target.value })}
              />
            </div>
          </div>
        </section>
      )}
    </>
  );
}
