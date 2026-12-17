"use client";

import { hasUnpublishedDraft, previewStatus } from "@/lib/preview-status";
import type { ProspectAsset } from "@/lib/prospects/assets";
import type {
  ProspectDemo,
  ProspectDemoBrief,
  ProspectInternalLinks,
} from "@/lib/types";
import { useI18n } from "@hacado/i18n/client";
import {
  businessIndustryDefinitions,
  currencyOptions,
  type Currency,
} from "@hacado/types/utils";
import { Button } from "@hacado/ui/button";
import { Combobox } from "@hacado/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@hacado/ui/dialog";
import { DurationInput } from "@hacado/ui/duration-input";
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
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AddProspectFileDialog } from "./add-prospect-file-dialog";
import { BrandStylesEditor, type ColorDraft } from "./brand-styles-editor";
import { LocalFilePreview } from "./local-file-preview";
import { UploadedFilePreview } from "./uploaded-file-preview";

const PlateMarkdownEditor = dynamic(
  () => import("@hacado/rte").then((mod) => mod.PlateMarkdownEditor),
  { ssr: false },
);

const emptyBrief: ProspectDemoBrief = {
  businessName: "",
  industryTemplate: "",
  services: [{ name: "" }],
};

export function ProspectForm({
  base,
  demo,
  initialAssets = [],
}: {
  base: string;
  demo?: ProspectDemo;
  initialAssets?: ProspectAsset[];
}) {
  const router = useRouter();
  const t = useI18n("ui");
  const [brief, setBrief] = useState<ProspectDemoBrief>(
    demo?.brief ?? emptyBrief,
  );

  const [colorRows, setColorRows] = useState<ColorDraft[]>(() => {
    const values = [...(demo?.brief.styling?.colors ?? [])];
    if (
      demo?.brief.primaryColor &&
      !values.some((item) => item.type === "primary")
    ) {
      values.push({ type: "primary", value: demo.brief.primaryColor });
    }

    return values.map((item, index) => ({ ...item, id: index }));
  });

  const nextColorId = useRef(colorRows.length);
  const [fonts, setFonts] = useState<
    NonNullable<NonNullable<ProspectDemoBrief["styling"]>["fonts"]>
  >(demo?.brief.styling?.fonts ?? {});

  const [slug, setSlug] = useState(demo?.slug ?? "");
  const [recordId, setRecordId] = useState(demo?._id);
  const [assets, setAssets] = useState(initialAssets);
  const [deleteAsset, setDeleteAsset] = useState<ProspectAsset | null>(null);
  const [deletingAsset, setDeletingAsset] = useState(false);
  const uploadedLogo = assets.find(
    (asset) => asset.kind === "logo" && asset.url === brief.logoUrl,
  );

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoImportUrl, setLogoImportUrl] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [additionalUrls, setAdditionalUrls] = useState<string[]>([]);
  const [internalLinks, setInternalLinks] = useState<ProspectInternalLinks>(
    demo?.internalLinks ?? {},
  );

  const [slugEdited, setSlugEdited] = useState(!!demo);
  const [saving, setSaving] = useState(false);
  const [serviceKeys, setServiceKeys] = useState(() =>
    (demo?.brief.services ?? emptyBrief.services).map((_, index) => index),
  );

  const [editingDescription, setEditingDescription] = useState<number | null>(
    null,
  );

  const nextServiceKey = useRef(serviceKeys.length);
  const industryOptions: { label: string; value: string; category: string }[] =
    businessIndustryDefinitions.map((industry) => ({
      label: t(`industry.${industry.id}`),
      value: industry.id,
      category: t(`industry.category.${industry.category}`),
    }));

  if (
    brief.industryTemplate &&
    !industryOptions.some((option) => option.value === brief.industryTemplate)
  ) {
    industryOptions.unshift({
      label: brief.industryTemplate,
      value: brief.industryTemplate,
      category: "Other",
    });
  }

  const update = (patch: Partial<ProspectDemoBrief>) => {
    setBrief((current) => ({ ...current, ...patch }));
  };

  const updateService = (
    index: number,
    patch: Partial<ProspectDemoBrief["services"][number]>,
  ) =>
    update({
      services: brief.services.map((service, i) =>
        i === index ? { ...service, ...patch } : service,
      ),
    });

  async function removeAsset() {
    if (!recordId || !deleteAsset) return;

    setDeletingAsset(true);
    try {
      const response = await fetch(
        `${base}/api/demos/${recordId}/assets/${deleteAsset._id}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        if (response.status === 409) {
          throw new Error(
            "This file is still referenced by the prospect or a demo page. Remove the reference before deleting it.",
          );
        }

        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Could not delete file.");
      }

      setAssets((current) =>
        current.filter((asset) => asset._id !== deleteAsset._id),
      );

      if (deleteAsset.kind === "logo") {
        setBrief((current) =>
          current.logoUrl === deleteAsset.url
            ? { ...current, logoUrl: undefined }
            : current,
        );
      }

      setDeleteAsset(null);
      toast.success("File deleted.");
      if (demo) router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete file.",
      );
    } finally {
      setDeletingAsset(false);
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deletingAsset) return;

    if (
      colorRows.some(
        (row) =>
          !row.type || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(row.value),
      )
    ) {
      toast.error("Choose a type and valid hex color for each color override.");
      return;
    }

    if (new Set(colorRows.map((row) => row.type)).size !== colorRows.length) {
      toast.error("Each color override type can only be used once.");
      return;
    }

    if (!brief.industryTemplate) {
      toast.error("Select an industry.");
      return;
    }

    if (
      brief.services.some(
        (service) => (service.description?.trim().length ?? 0) > 1000,
      )
    ) {
      toast.error("Service descriptions must be 1,000 characters or fewer.");
      return;
    }

    if (
      brief.services.some((service) => (service.durationMinutes ?? 0) > 1440)
    ) {
      toast.error("Service duration cannot exceed 24 hours.");
      return;
    }

    setSaving(true);
    try {
      const colors = colorRows.map(({ type, value }) => ({
        type: type!,
        value,
      }));

      const primary =
        colors.find((item) => item.type === "primary")?.value ?? "";

      const primaryColor =
        primary.length === 4
          ? `#${[...primary.slice(1)].map((digit) => digit + digit).join("")}`
          : primary;

      const updatedBrief = {
        ...brief,
        primaryColor,
        styling: { colors, fonts },
      };

      const response = await fetch(
        `${base}/api/demos${recordId ? `/${recordId}` : ""}`,
        {
          method: recordId ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            recordId
              ? { ...updatedBrief, internalLinks }
              : { slug, brief: updatedBrief, internalLinks },
          ),
        },
      );

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Could not save prospect.");
      }

      const id = recordId || (result._id as string);
      setRecordId(id);

      async function upload(
        payload: FormData | { kind: "logo" | "additional"; url: string },
      ) {
        const isForm = payload instanceof FormData;
        const response = await fetch(`${base}/api/demos/${id}/assets`, {
          method: "POST",
          ...(isForm
            ? { body: payload }
            : {
                headers: { "content-type": "application/json" },
                body: JSON.stringify(payload),
              }),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || "Could not upload file.");
        }

        const asset = data as ProspectAsset;
        setAssets((current) => [asset, ...current]);
        if (asset.kind === "logo") {
          setBrief((current) => ({ ...current, logoUrl: asset.url }));
        }
      }

      if (logoFile) {
        const form = new FormData();
        form.set("kind", "logo");
        form.set("file", logoFile);
        await upload(form);
        setLogoFile(null);
        if (logoInputRef.current) logoInputRef.current.value = "";
      } else if (logoImportUrl) {
        await upload({ kind: "logo", url: logoImportUrl });
        setLogoImportUrl("");
      }

      for (const file of files) {
        const form = new FormData();
        form.set("kind", "additional");
        form.set("file", file);
        await upload(form);
        setFiles((current) => current.filter((item) => item !== file));
      }

      for (const url of additionalUrls) {
        await upload({ kind: "additional", url });
        setAdditionalUrls((current) => current.slice(1));
      }

      if (demo) {
        toast.success(
          demo.draft
            ? "Prospect saved. Payment settings are available in the draft; generate a new draft to apply other brief changes."
            : "Prospect saved. Generate a draft to create the demo.",
        );

        router.refresh();
      } else {
        toast.success("Prospect created.");
        router.push(base || "/");
        router.refresh();
      }
    } catch (e) {
      if (demo) router.refresh();
      toast.error(
        `${e instanceof Error ? e.message : "Could not save prospect."}${recordId || !demo ? " If the prospect was created, retry to upload the remaining files." : ""}`,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <Link
        href={base || "/"}
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Prospects
      </Link>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          {demo ? "Edit prospect" : "New prospect"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Add the details we should use to create a personalized demo.
        </p>
      </div>
      {demo && previewStatus(demo) === "outdated" && (
        <div
          role="status"
          className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <p className="font-medium">Preview out of date</p>
          <p className="mt-1">
            The saved prospect details or images have changed since this preview
            was generated. Generate a new draft from Prospects to apply them.
          </p>
          <Link
            href={base || "/"}
            className="mt-2 inline-block font-medium underline"
          >
            Go to Prospects
          </Link>
        </div>
      )}
      {demo && hasUnpublishedDraft(demo) && (
        <div
          role="status"
          className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <p className="font-medium">Unpublished changes</p>
          <p className="mt-1">
            The draft preview has changes that are not on the published site.
            Publish the draft from Prospects to make them live.
          </p>
          <Link
            href={base || "/"}
            className="mt-2 inline-block font-medium underline"
          >
            Go to Prospects
          </Link>
        </div>
      )}
      <form onSubmit={save} className="space-y-6">
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-semibold">Business details</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The basics for this prospect and their demo site.
          </p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="business">Business name</Label>
              <Input
                id="business"
                required
                maxLength={160}
                value={brief.businessName}
                onChange={(e) => {
                  const value = e.target.value;
                  update({ businessName: value });
                  if (!slugEdited) {
                    setSlug(
                      value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, "")
                        .slice(0, 63),
                    );
                  }
                }}
                placeholder="e.g. Willow Studio"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Demo subdomain</Label>
              <Input
                id="slug"
                required
                maxLength={63}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                disabled={!!recordId}
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(e.target.value);
                }}
                placeholder="willow-studio"
              />
              <p className="text-xs text-muted-foreground">
                Lowercase letters, numbers and hyphens.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="industry">Industry</Label>
              <Combobox
                id="industry"
                aria-label="Industry"
                useCategories
                values={industryOptions}
                value={brief.industryTemplate}
                onItemSelect={(value) => update({ industryTemplate: value })}
                placeholder="Choose an industry"
                searchLabel="Search industries"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="logo-file">
                Logo <span className="text-muted-foreground">(optional)</span>
              </Label>
              {uploadedLogo && recordId ? (
                <UploadedFilePreview
                  asset={uploadedLogo}
                  href={`${base}/api/demos/${recordId}/assets/${uploadedLogo._id}`}
                  disabled={saving || deletingAsset}
                  onDelete={() => setDeleteAsset(uploadedLogo)}
                />
              ) : (
                brief.logoUrl && (
                  <a
                    href={brief.logoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-sm underline"
                  >
                    View current logo
                  </a>
                )
              )}
              <Input
                id="logo-file"
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => {
                  setLogoFile(e.target.files?.[0] ?? null);
                  setLogoImportUrl("");
                }}
              />
              {logoFile && (
                <LocalFilePreview
                  file={logoFile}
                  onRemove={() => {
                    setLogoFile(null);
                    if (logoInputRef.current) logoInputRef.current.value = "";
                  }}
                />
              )}
              <Label
                htmlFor="logo-url"
                className="text-xs text-muted-foreground"
              >
                Or import a logo from a URL
              </Label>
              <Input
                id="logo-url"
                type="url"
                value={logoImportUrl}
                onChange={(e) => {
                  setLogoImportUrl(e.target.value);
                  setLogoFile(null);
                  if (logoInputRef.current) logoInputRef.current.value = "";
                }}
                placeholder="https://..."
              />
              <p className="text-xs text-muted-foreground">
                PNG, JPEG, WebP or GIF, up to 10 MB. Saved when you save the
                prospect.
              </p>
            </div>
          </div>
        </section>
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-semibold">About the business</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Optional details help create a more specific home page. Include only
            information the business can substantiate.
          </p>
          <div className="mt-6 grid min-w-0 gap-5 sm:grid-cols-2">
            {(
              [
                [
                  "businessDescription",
                  "Business description",
                  "What does the business do, and what makes it distinctive?",
                  3000,
                ],
                [
                  "targetAudience",
                  "Audience",
                  "Who does the business serve?",
                  1000,
                ],
                [
                  "specialties",
                  "Specialties",
                  "Signature services or areas of expertise",
                  1500,
                ],
                [
                  "locationDetails",
                  "Location details",
                  "Relevant details about the location or service area",
                  1000,
                ],
                [
                  "brandPersonality",
                  "Brand personality",
                  "For example: playful, elegant, calm, or bold",
                  1000,
                ],
                [
                  "testimonials",
                  "Testimonials",
                  "Provided quotes and their attribution, if available",
                  4000,
                ],
              ] as const
            ).map(([field, label, placeholder, maxLength]) => (
              <div key={field} className="min-w-0 space-y-2">
                <Label htmlFor={field}>
                  {label}{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id={field}
                  maxLength={maxLength}
                  value={brief[field] ?? ""}
                  onChange={(event) => update({ [field]: event.target.value })}
                  placeholder={placeholder}
                />
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-semibold">Existing online presence</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            For your team's reference only. These links won't appear on the demo
            site.
          </p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="instagram-url">Instagram page</Label>
              <Input
                id="instagram-url"
                type="url"
                pattern="https?://.+"
                maxLength={2048}
                placeholder="https://instagram.com/..."
                value={internalLinks.instagramUrl ?? ""}
                onChange={(e) => {
                  setInternalLinks((current) => ({
                    ...current,
                    instagramUrl: e.target.value,
                  }));
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="website-url">Existing website</Label>
              <Input
                id="website-url"
                type="url"
                pattern="https?://.+"
                maxLength={2048}
                placeholder="https://example.com"
                value={internalLinks.websiteUrl ?? ""}
                onChange={(e) => {
                  setInternalLinks((current) => ({
                    ...current,
                    websiteUrl: e.target.value,
                  }));
                }}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="booking-url">Existing booking link</Label>
              <Input
                id="booking-url"
                type="url"
                pattern="https?://.+"
                maxLength={2048}
                placeholder="https://..."
                value={internalLinks.bookingUrl ?? ""}
                onChange={(e) => {
                  setInternalLinks((current) => ({
                    ...current,
                    bookingUrl: e.target.value,
                  }));
                }}
              />
            </div>
          </div>
        </section>
        <BrandStylesEditor
          colorRows={colorRows}
          onColorsChange={(rows) => {
            setColorRows(rows);
          }}
          fonts={fonts}
          onFontsChange={(next) => {
            setFonts(next);
          }}
          nextColorId={() => nextColorId.current++}
        />
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold">Additional files</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Add reference files, such as photos from the prospect's website
                or Instagram. Images can be used in the demo.
              </p>
            </div>
            <AddProspectFileDialog
              disabled={saving}
              onFile={(file) => {
                setFiles((current) => [...current, file]);
              }}
              onUrl={(url) => {
                setAdditionalUrls((current) => [...current, url]);
              }}
            />
          </div>
          <div className="mt-5 space-y-3">
            {files.length === 0 &&
              additionalUrls.length === 0 &&
              !assets.some((asset) => asset.kind === "additional") && (
                <p className="text-sm text-muted-foreground">
                  No additional files yet.
                </p>
              )}
            {additionalUrls.map((url, index) => (
              <div
                key={`${url}-${index}`}
                className="flex min-w-0 items-center gap-2 rounded-lg border p-3"
              >
                <span className="min-w-0 flex-1 truncate text-sm" title={url}>
                  {url}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove URL ${index + 1}`}
                  onClick={() =>
                    setAdditionalUrls((current) =>
                      current.filter((_, i) => i !== index),
                    )
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
            {files.map((file, index) => (
              <LocalFilePreview
                key={`${file.name}-${index}`}
                file={file}
                onRemove={() =>
                  setFiles((current) => current.filter((_, i) => i !== index))
                }
              />
            ))}
            {assets
              .filter((asset) => asset.kind === "additional")
              .map((asset) => (
                <UploadedFilePreview
                  key={asset._id}
                  asset={asset}
                  href={`${base}/api/demos/${recordId}/assets/${asset._id}`}
                  disabled={saving || deletingAsset}
                  onDelete={() => setDeleteAsset(asset)}
                />
              ))}
          </div>
        </section>
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-semibold">Contact details</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Optional details to include on the demo site.
          </p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={brief.email ?? ""}
                onChange={(e) => update({ email: e.target.value })}
                placeholder="hello@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                maxLength={80}
                value={brief.phone ?? ""}
                onChange={(e) => update({ phone: e.target.value })}
                placeholder="(555) 000-0000"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                maxLength={500}
                value={brief.address ?? ""}
                onChange={(e) => update({ address: e.target.value })}
                placeholder="Street, city, region"
              />
            </div>
          </div>
        </section>
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold">Services</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                These appear in the simulated booking flow. Services with the
                same group appear together.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={brief.services.length >= 50}
              onClick={() => {
                setServiceKeys((keys) => [...keys, nextServiceKey.current++]);
                update({ services: [...brief.services, { name: "" }] });
              }}
            >
              <Plus className="size-4" /> Add service
            </Button>
          </div>
          <div className="mt-5 space-y-4">
            {brief.services.map((service, index) => (
              <div
                key={serviceKeys[index]}
                className="rounded-lg border bg-muted/30 p-4"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-medium">
                    Service {index + 1}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove service ${index + 1}`}
                    disabled={brief.services.length === 1}
                    onClick={() => {
                      if (editingDescription === serviceKeys[index]) {
                        setEditingDescription(null);
                      }

                      setServiceKeys((keys) =>
                        keys.filter((_, i) => i !== index),
                      );

                      update({
                        services: brief.services.filter((_, i) => i !== index),
                      });
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-2 sm:col-span-2">
                    <Label htmlFor={`service-${index}`}>Service name</Label>
                    <Input
                      id={`service-${index}`}
                      required
                      maxLength={160}
                      value={service.name}
                      onChange={(e) =>
                        updateService(index, { name: e.target.value })
                      }
                      placeholder="e.g. Haircut"
                    />
                  </div>
                  <div className="min-w-0 space-y-2 sm:col-span-2">
                    <Label htmlFor={`service-group-${serviceKeys[index]}`}>
                      Group{" "}
                      <span className="text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id={`service-group-${serviceKeys[index]}`}
                      maxLength={120}
                      value={service.group ?? ""}
                      onChange={(e) =>
                        updateService(index, { group: e.target.value })
                      }
                      placeholder="e.g. Hair care"
                    />
                  </div>
                  <div className="min-w-0 space-y-2 sm:col-span-2">
                    <Label id={`description-label-${serviceKeys[index]}`}>
                      Description{" "}
                      <span className="text-muted-foreground">(optional)</span>
                    </Label>
                    <div
                      role="group"
                      className="min-w-0"
                      aria-labelledby={`description-label-${serviceKeys[index]}`}
                    >
                      {editingDescription === serviceKeys[index] ? (
                        <PlateMarkdownEditor
                          className="bg-background px-4 sm:px-4 pb-16"
                          value={service.description ?? ""}
                          onChange={(value) =>
                            updateService(index, { description: value })
                          }
                        />
                      ) : (
                        <button
                          type="button"
                          className="min-h-20 w-full rounded-md border bg-background px-4 py-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={`Edit description for service ${index + 1}`}
                          onClick={() =>
                            setEditingDescription(serviceKeys[index]!)
                          }
                        >
                          <span
                            className={
                              service.description
                                ? "whitespace-pre-wrap break-words"
                                : "text-muted-foreground"
                            }
                          >
                            {service.description || "Add a description"}
                          </span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Up to 1,000 characters including formatting.
                    </p>
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label id={`duration-label-${serviceKeys[index]}`}>
                      Duration
                    </Label>
                    <div
                      role="group"
                      aria-labelledby={`duration-label-${serviceKeys[index]}`}
                    >
                      <DurationInput
                        value={service.durationMinutes ?? null}
                        onChange={(value) =>
                          updateService(index, {
                            durationMinutes: value ?? undefined,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor={`price-${index}`}>Price</Label>
                    <Input
                      id={`price-${index}`}
                      type="number"
                      min={0}
                      step="any"
                      value={service.price ?? ""}
                      onChange={(e) =>
                        updateService(index, {
                          price: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        })
                      }
                      placeholder="Optional"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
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
                value={brief.demoPayment?.mode ?? "off"}
                onValueChange={(mode) => {
                  const currency = brief.demoPayment?.currency ?? "USD";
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
            {brief.demoPayment && (
              <div className="min-w-0 space-y-2">
                <Label htmlFor="demo-payment-currency">Currency</Label>
                <Select
                  value={brief.demoPayment.currency}
                  onValueChange={(currency) =>
                    update({
                      demoPayment: {
                        ...brief.demoPayment!,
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
            {brief.demoPayment && brief.demoPayment.mode !== "full" && (
              <div className="min-w-0 space-y-2">
                <Label htmlFor="demo-payment-amount">
                  {brief.demoPayment.mode === "percentage"
                    ? "Deposit percentage"
                    : "Deposit amount"}
                </Label>
                <Input
                  id="demo-payment-amount"
                  type="number"
                  required
                  min="0.01"
                  max={brief.demoPayment.mode === "percentage" ? 100 : 1000000}
                  step="any"
                  value={brief.demoPayment.amount || ""}
                  onChange={(event) => {
                    if (
                      brief.demoPayment &&
                      brief.demoPayment.mode !== "full"
                    ) {
                      update({
                        demoPayment: {
                          ...brief.demoPayment,
                          amount: Number(event.target.value),
                        },
                      });
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  {brief.demoPayment.mode === "fixed"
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
            value={brief.instructions ?? ""}
            onChange={(e) => update({ instructions: e.target.value })}
            placeholder="For example: a calm, modern feel with warm natural tones."
          />
        </section>
        <div className="flex justify-end gap-3 pb-8">
          <Button asChild variant="outline">
            <Link href={base || "/"}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={saving || deletingAsset}>
            {saving ? "Saving..." : demo ? "Save changes" : "Create prospect"}
          </Button>
        </div>
      </form>
      <Dialog
        open={!!deleteAsset}
        onOpenChange={(open) => {
          if (!open && !deletingAsset) setDeleteAsset(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete file?</DialogTitle>
            <DialogDescription>
              Permanently delete {deleteAsset?.name}? This also removes it from
              prospect storage.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deletingAsset}
              onClick={() => setDeleteAsset(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingAsset}
              onClick={() => void removeAsset()}
            >
              {deletingAsset ? "Deleting..." : "Delete file"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
