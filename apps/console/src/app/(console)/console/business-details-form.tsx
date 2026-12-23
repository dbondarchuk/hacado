"use client";
import type { ProspectAsset } from "@/lib/prospects/assets";
import {
  ProspectBusiness,
  prospectBusinessSchema,
  ProspectDemo,
  ProspectDemoJob,
  ProspectInput,
  type Prospect,
  type ProspectService,
  type ProspectServiceInput,
} from "@/lib/types";
import { useI18n } from "@hacado/i18n/client";
import {
  businessIndustryDefinitions,
  countryOptions,
  zBusinessIndustry,
  type Country,
} from "@hacado/types/utils";
import { SaveButton } from "@hacado/ui-admin/save-button";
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
import {
  ResponsiveTabsList,
  TabsContent,
  TabsTrigger,
  TabsViaUrl,
} from "@hacado/ui/tabs";
import { Textarea } from "@hacado/ui/textarea";
import { Plus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { AddProspectFileDialog } from "./add-prospect-file-dialog";
import { LocalFilePreview } from "./local-file-preview";
import { OutreachMessageField } from "./outreach-message-field";
import { ProspectProfileFields } from "./prospect-profile-form";
import { DemoManager } from "./ui";
import { UploadedFilePreview } from "./uploaded-file-preview";

function focusMarkdownEditor(element: HTMLElement | null) {
  if (!element) return;

  element.focus({ preventScroll: true });
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  const selection = element.ownerDocument.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

const MarkdownEditor = dynamic(
  () => import("@hacado/rte-inline").then((mod) => mod.MarkdownEditor),
  { ssr: false },
);

type ManagedDemo = ProspectDemo & { latestJob: ProspectDemoJob | null };
const profileValues = (prospect: Prospect): ProspectInput => ({
  businessName: prospect.businessName,
  email: prospect.email ?? "",
  phone: prospect.phone ?? "",
  current_booking_method: prospect.current_booking_method ?? "",
  google_maps_url: prospect.google_maps_url ?? "",
  rating: prospect.rating,
  notes: prospect.notes ?? "",
  opener_variant: prospect.opener_variant ?? "",
  status: prospect.status ?? "discovered",
  message: prospect.message ?? "",
  instagram_url: prospect.instagram_url ?? "",
  website_url: prospect.website_url ?? "",
  booking_url: prospect.booking_url ?? "",
});

export function BusinessDetailsForm({
  base,
  prospect,
  initialAssets = [],
  initialServices,
  initialDemos,
  demoBaseDomain,
  demoOrigin,
}: {
  base: string;
  prospect: Prospect;
  initialAssets?: ProspectAsset[];
  initialServices: ProspectService[];
  initialDemos: ManagedDemo[];
  demoBaseDomain?: string;
  demoOrigin?: string;
}) {
  const router = useRouter();
  const t = useI18n("ui");
  const recordId = prospect._id;
  const savedServices = initialServices;
  const profileKeys = new Set(Object.keys(profileValues(prospect)));
  const savedBusiness = Object.fromEntries(
    Object.keys(prospectBusinessSchema.shape)
      .filter((key) => !profileKeys.has(key) && key in prospect)
      .map((key) => [key, prospect[key as keyof Prospect]]),
  ) as ProspectBusiness;

  const businessForm = useForm<{
    profile: ProspectInput;
    business: ProspectBusiness;
    logoChange: string;
  }>({
    defaultValues: {
      profile: profileValues(prospect),
      business: savedBusiness,
      logoChange: "",
    },
  });

  const servicesForm = useForm<{
    services: ProspectServiceInput[];
  }>({ defaultValues: { services: savedServices } });

  const filesForm = useForm<{ changed: boolean }>({
    defaultValues: { changed: false },
  });

  const profile = businessForm.watch("profile");
  const businessValues = businessForm.watch("business");
  const serviceValues = servicesForm.watch("services");
  const brief: ProspectBusiness & { services: ProspectServiceInput[] } = {
    ...businessValues,
    businessName: profile.businessName,
    industry: businessValues.industry,
    services: serviceValues,
  };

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
  const [saving, setSaving] = useState(false);
  const [serviceKeys, setServiceKeys] = useState(() =>
    savedServices.map((_, i) => i),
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

  const update = (
    patch: Partial<ProspectBusiness> & { services?: ProspectServiceInput[] },
  ) => {
    if ("services" in patch) {
      servicesForm.setValue("services", patch.services ?? [], {
        shouldDirty: true,
      });
    } else {
      businessForm.setValue(
        "business",
        { ...businessForm.getValues("business"), ...patch },
        { shouldDirty: true },
      );
    }
  };

  const updateService = (index: number, patch: Partial<ProspectServiceInput>) =>
    update({
      services: brief.services.map((service, i) =>
        i === index ? { ...service, ...patch } : service,
      ),
    });

  async function request(path: string, init: RequestInit) {
    const response = await fetch(
      `${base}/api/prospects/${recordId}${path}`,
      init,
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not save changes.");

    return data;
  }

  async function upload(
    payload: FormData | { kind: "logo" | "additional"; url: string },
  ) {
    const isForm = payload instanceof FormData;
    const data = await request("/assets", {
      method: "POST",
      ...(isForm
        ? { body: payload }
        : {
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload),
          }),
    });

    const asset = data as ProspectAsset;
    setAssets((current) => [asset, ...current]);
    return asset;
  }

  async function removeAsset() {
    if (!deleteAsset) return;

    setDeletingAsset(true);
    try {
      const response = await fetch(
        `${base}/api/prospects/${recordId}/assets/${deleteAsset._id}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          response.status === 409
            ? "This file is still referenced by a demo page. Remove the reference before deleting it."
            : data.error || "Could not delete file.",
        );
      }

      setAssets((current) =>
        current.filter((asset) => asset._id !== deleteAsset._id),
      );

      if (
        deleteAsset.kind === "logo" &&
        businessForm.getValues("business.logoUrl") === deleteAsset.url
      ) {
        const values = businessForm.getValues();
        const defaults = businessForm.formState.defaultValues;
        businessForm.reset({
          profile: defaults?.profile as ProspectInput,
          business: { ...defaults?.business, logoUrl: undefined },
          logoChange: defaults?.logoChange ?? "",
        });

        businessForm.setValue("profile", values.profile, { shouldDirty: true });
        businessForm.setValue(
          "business",
          { ...values.business, logoUrl: undefined },
          { shouldDirty: true },
        );

        businessForm.setValue("logoChange", values.logoChange, {
          shouldDirty: true,
        });
      }

      setDeleteAsset(null);
      toast.success("File deleted.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete file.",
      );
    } finally {
      setDeletingAsset(false);
    }
  }

  async function saveBusiness(values: {
    profile: ProspectInput;
    business: ProspectBusiness;
    logoChange: string;
  }) {
    businessForm.clearErrors("root");
    setSaving(true);
    try {
      const business = { ...values.business };
      if (!business.industry) delete business.industry;
      await request("", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values.profile, ...business }),
      });

      if (logoFile) {
        const data = new FormData();
        data.set("kind", "logo");
        data.set("file", logoFile);
        business.logoUrl = (await upload(data)).url;
      } else if (logoImportUrl) {
        business.logoUrl = (
          await upload({ kind: "logo", url: logoImportUrl })
        ).url;
      }

      setLogoFile(null);
      setLogoImportUrl("");
      if (logoInputRef.current) logoInputRef.current.value = "";
      businessForm.reset({ profile: values.profile, business, logoChange: "" });
      toast.success("Business details saved.");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not save business details.";

      businessForm.setError("root.serverError", { type: "server", message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function saveServices(values: { services: ProspectServiceInput[] }) {
    servicesForm.clearErrors("root");
    setSaving(true);
    try {
      if (initialDemos.length && values.services.length === 0) {
        throw new Error(
          "Keep at least one service while this prospect has demos.",
        );
      }

      if (
        values.services.some(
          (service) => (service.description?.length ?? 0) > 1000,
        )
      ) {
        throw new Error(
          "Service descriptions must be 1,000 characters or fewer.",
        );
      }

      if (
        values.services.some((service) => (service.durationMinutes ?? 0) > 1440)
      ) {
        throw new Error("Service duration cannot exceed 24 hours.");
      }

      const saved = await request("/services", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ services: values.services }),
      });

      servicesForm.reset({ services: saved });
      toast.success("Services saved.");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save services.";

      servicesForm.setError("root.serverError", { type: "server", message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function saveFiles() {
    filesForm.clearErrors("root");
    setSaving(true);
    try {
      for (const file of files) {
        const data = new FormData();
        data.set("kind", "additional");
        data.set("file", file);
        await upload(data);
        setFiles((current) => current.filter((item) => item !== file));
      }

      for (const url of additionalUrls) {
        await upload({ kind: "additional", url });
        setAdditionalUrls((current) => current.slice(1));
      }

      filesForm.reset({ changed: false });
      toast.success("Files saved.");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not upload file.";

      filesForm.setError("root.serverError", { type: "server", message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          {prospect.businessName}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage this prospect and their demo sites.
        </p>
      </div>
      <TabsViaUrl defaultValue="business">
        <ResponsiveTabsList variant="line" dontScrollIntoView>
          <TabsTrigger value="business">Business</TabsTrigger>
          <TabsTrigger value="files">Files</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
          <TabsTrigger value="demos">Demos</TabsTrigger>
        </ResponsiveTabsList>
        <TabsContent
          value="business"
          forceMount
          noMotion
          className="data-[state=inactive]:hidden"
        >
          <form
            onSubmit={businessForm.handleSubmit(saveBusiness)}
            className="mx-auto space-y-6 pt-4"
          >
            <ProspectProfileFields
              value={profile}
              messageEditor={
                <OutreachMessageField
                  base={base}
                  prospectId={recordId}
                  value={profile.message ?? ""}
                  onChange={(message, openerVariant) => {
                    businessForm.setValue("profile.message", message, {
                      shouldDirty: true,
                    });

                    if (
                      openerVariant &&
                      !businessForm.getValues("profile.opener_variant")?.trim()
                    ) {
                      businessForm.setValue(
                        "profile.opener_variant",
                        openerVariant,
                        { shouldDirty: true },
                      );
                    }
                  }}
                  context={() => ({
                    business: prospectBusinessSchema.parse({
                      ...businessForm.getValues("profile"),
                      ...businessForm.getValues("business"),
                    }),
                    services: servicesForm.getValues("services"),
                    openerVariant:
                      businessForm.getValues("profile.opener_variant") ?? "",
                    notes: businessForm.getValues("profile.notes") ?? "",
                  })}
                />
              }
              update={(patch) =>
                businessForm.setValue(
                  "profile",
                  { ...businessForm.getValues("profile"), ...patch },
                  { shouldDirty: true },
                )
              }
              industry={
                <div className="space-y-2">
                  <Label htmlFor="industry">Industry</Label>
                  <Combobox
                    id="industry"
                    aria-label="Industry"
                    useCategories
                    values={industryOptions}
                    value={brief.industry ?? ""}
                    onItemSelect={(value) =>
                      update({ industry: zBusinessIndustry.parse(value) })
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
                      <Label htmlFor={`address-${key}`}>{label}</Label>
                      <Input
                        id={`address-${key}`}
                        maxLength={maxLength}
                        value={brief.address?.[key] ?? ""}
                        onChange={(event) =>
                          update({
                            address: {
                              ...brief.address,
                              [key]: event.target.value,
                            },
                          })
                        }
                      />
                    </div>
                  ))}
                  <div className="space-y-2">
                    <Label htmlFor="address-country">Country</Label>
                    <Select
                      value={brief.address?.addressCountry ?? ""}
                      onValueChange={(value) =>
                        update({
                          address: {
                            ...brief.address,
                            addressCountry: value as Country,
                          },
                        })
                      }
                    >
                      <SelectTrigger id="address-country">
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
                <Label htmlFor="logo-file">
                  Logo <span className="text-muted-foreground">(optional)</span>
                </Label>
                {uploadedLogo && recordId ? (
                  <UploadedFilePreview
                    asset={uploadedLogo}
                    href={`${base}/api/prospects/${recordId}/assets/${uploadedLogo._id}`}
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
                    businessForm.setValue(
                      "logoChange",
                      e.target.files?.[0]?.name ?? "",
                      { shouldDirty: true },
                    );

                    setLogoImportUrl("");
                  }}
                />
                {logoFile && (
                  <LocalFilePreview
                    file={logoFile}
                    onRemove={() => {
                      setLogoFile(null);
                      businessForm.setValue("logoChange", "", {
                        shouldDirty: true,
                      });

                      if (logoInputRef.current) {
                        logoInputRef.current.value = "";
                      }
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
                    businessForm.setValue("logoChange", e.target.value, {
                      shouldDirty: true,
                    });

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
            </ProspectProfileFields>
            <section className="rounded-xl border bg-card p-5 md:p-6">
              <h2 className="font-semibold">About the business</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Optional details help create a more specific home page. Include
                only information the business can substantiate.
              </p>
              <div className="mt-6 grid min-w-0 gap-5 sm:grid-cols-1">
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
                      autoResize
                      className="min-h-20"
                      maxLength={maxLength}
                      value={brief[field] ?? ""}
                      onChange={(event) =>
                        update({ [field]: event.target.value })
                      }
                      placeholder={placeholder}
                    />
                  </div>
                ))}
              </div>
            </section>
            <SaveButton
              form={businessForm}
              disabled={saving || deletingAsset}
              ignoreInvalid
              onDiscard={() => {
                businessForm.reset();
                setLogoFile(null);
                setLogoImportUrl("");
                if (logoInputRef.current) logoInputRef.current.value = "";
              }}
            />
          </form>
        </TabsContent>
        <TabsContent
          value="files"
          forceMount
          noMotion
          className="data-[state=inactive]:hidden"
        >
          <form
            onSubmit={filesForm.handleSubmit(saveFiles)}
            className="mx-auto space-y-6 pt-4"
          >
            <section className="rounded-xl border bg-card p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-semibold">Additional files</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Add reference files, such as photos from the prospect's
                    website or Instagram. Images can be used in the demo.
                  </p>
                </div>
                <AddProspectFileDialog
                  disabled={saving}
                  onFile={(file) => {
                    setFiles((current) => [...current, file]);
                    filesForm.setValue("changed", true, { shouldDirty: true });
                  }}
                  onUrl={(url) => {
                    setAdditionalUrls((current) => [...current, url]);
                    filesForm.setValue("changed", true, { shouldDirty: true });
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
                    <span
                      className="min-w-0 flex-1 truncate text-sm"
                      title={url}
                    >
                      {url}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove URL ${index + 1}`}
                      onClick={() => {
                        setAdditionalUrls((current) =>
                          current.filter((_, i) => i !== index),
                        );

                        filesForm.setValue(
                          "changed",
                          additionalUrls.length > 1 || files.length > 0,
                          { shouldDirty: true },
                        );
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
                {files.map((file, index) => (
                  <LocalFilePreview
                    key={`${file.name}-${index}`}
                    file={file}
                    onRemove={() => {
                      setFiles((current) =>
                        current.filter((_, i) => i !== index),
                      );

                      filesForm.setValue(
                        "changed",
                        files.length > 1 || additionalUrls.length > 0,
                        { shouldDirty: true },
                      );
                    }}
                  />
                ))}
                {assets
                  .filter((asset) => asset.kind === "additional")
                  .map((asset) => (
                    <UploadedFilePreview
                      key={asset._id}
                      asset={asset}
                      href={`${base}/api/prospects/${recordId}/assets/${asset._id}`}
                      disabled={saving || deletingAsset}
                      onDelete={() => setDeleteAsset(asset)}
                    />
                  ))}
              </div>
            </section>
            <SaveButton
              form={filesForm}
              disabled={saving || deletingAsset}
              ignoreInvalid
              onDiscard={() => {
                filesForm.reset();
                setFiles([]);
                setAdditionalUrls([]);
              }}
            />
          </form>
        </TabsContent>
        <TabsContent
          value="services"
          forceMount
          noMotion
          className="data-[state=inactive]:hidden"
        >
          <form
            onSubmit={servicesForm.handleSubmit(saveServices)}
            className="mx-auto space-y-6 pt-4"
          >
            <section className="rounded-xl border bg-card p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-semibold">Services</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    These appear in the simulated booking flow. Services with
                    the same group appear together.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={brief.services.length >= 50}
                  onClick={() => {
                    setServiceKeys((keys) => [
                      ...keys,
                      nextServiceKey.current++,
                    ]);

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
                        onClick={() => {
                          if (editingDescription === serviceKeys[index]) {
                            setEditingDescription(null);
                          }

                          setServiceKeys((keys) =>
                            keys.filter((_, i) => i !== index),
                          );

                          update({
                            services: brief.services.filter(
                              (_, i) => i !== index,
                            ),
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
                          <span className="text-muted-foreground">
                            (optional)
                          </span>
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
                          <span className="text-muted-foreground">
                            (optional)
                          </span>
                        </Label>
                        <div
                          role="group"
                          className="min-w-0"
                          aria-labelledby={`description-label-${serviceKeys[index]}`}
                        >
                          {editingDescription === serviceKeys[index] ? (
                            <MarkdownEditor
                              fixedToolbar
                              ref={focusMarkdownEditor}
                              aria-labelledby={`description-label-${serviceKeys[index]}`}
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
            <SaveButton
              form={servicesForm}
              disabled={saving || deletingAsset}
              ignoreInvalid
              onDiscard={() => {
                const saved =
                  servicesForm.formState.defaultValues?.services ?? [];

                servicesForm.reset();
                setServiceKeys(saved.map((_, i) => i));
                nextServiceKey.current = saved.length;
                setEditingDescription(null);
              }}
            />
          </form>
        </TabsContent>
        <TabsContent
          value="demos"
          forceMount
          noMotion
          className="data-[state=inactive]:hidden"
        >
          <div className="pt-4">
            <DemoManager
              prospect={prospect}
              services={initialServices}
              key={initialDemos
                .map(
                  (demo) =>
                    `${demo._id}:${demo.revision}:${demo.latestJob?.status ?? ""}`,
                )
                .join("|")}
              prospectId={recordId}
              initialDemos={initialDemos}
              base={base}
              demoBaseDomain={demoBaseDomain}
              demoOrigin={demoOrigin}
            />
          </div>
        </TabsContent>
      </TabsViaUrl>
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
