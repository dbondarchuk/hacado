"use client";

import { importProviderPage } from "@/components/install/actions/import-provider";
import {
  newInstallServiceClientId,
  normalizeSlug,
} from "@/components/install/constants";
import {
  discardInstallImport,
  getImportBackup,
} from "@/components/install/import-draft";
import type { ImportProvider } from "@/components/install/import-providers";
import { useInstallWizard } from "@/components/install/install-wizard-context";
import { useI18n } from "@hacado/i18n/client";
import { zCountry, zCurrency } from "@hacado/types/utils";
import { Button } from "@hacado/ui/button";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogDescription as DialogDescription,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
} from "@hacado/ui/responsive-dialog";
import { Spinner } from "@hacado/ui/spinner";
import {
  CheckCircle2,
  Download,
  Images,
  ListChecks,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { useState } from "react";

export function StepImport() {
  const t = useI18n("install");
  const { p, setP, setStep } = useInstallWizard();
  const [url, setUrl] = useState("");
  const [provider, setProvider] = useState<ImportProvider>("booksy");
  const providers: {
    id: ImportProvider;
    name: string;
    color: string;
    placeholder: string;
  }[] = [
    {
      id: "booksy",
      name: "Booksy",
      color: "bg-[#0ba3ad] hover:bg-[#098c95] text-white",
      placeholder: "https://booksy.com/en-us/...",
    },
    {
      id: "glossgenius",
      name: "GlossGenius",
      color: "bg-[#171717] hover:bg-[#333333] text-white",
      placeholder: "https://yourbusiness.glossgenius.com",
    },
    {
      id: "setmore",
      name: "Setmore",
      color: "bg-[#315efb] hover:bg-[#244bd4] text-white",
      placeholder: "https://yourbusiness.setmore.com",
    },
    {
      id: "fresha",
      name: "Fresha",
      color: "bg-[#101828] hover:bg-[#344054] text-white",
      placeholder: "https://www.fresha.com/a/...",
    },
  ];

  const selected = providers.find((item) => item.id === provider)!;
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const imported = Boolean(p.importBackup && p.importSummary);
  const [result, setResult] = useState<
    "success" | "invalid_url" | "unavailable" | null
  >(null);

  async function runImport() {
    if (loading) return;

    setLoading(true);
    setResult(null);
    try {
      const response = await importProviderPage(provider, url.trim());
      if (!response.ok) {
        setResult(
          response.code === "invalid_url" ? "invalid_url" : "unavailable",
        );

        return;
      }

      const data = response.data;
      const country = zCountry.safeParse(data.country);
      const currency = zCurrency.safeParse(data.currency);
      setP((prev) => {
        const backup = getImportBackup(prev);

        return {
          ...prev,
          ...backup,
          importBackup: backup,
          importSummary: {
            services: data.services.length,
            photos: response.imagesImported,
            photosFailed: response.imagesFailed,
          },
          importWorkspacePending: true,
          businessName: data.name,
          businessAbout: data.about,
          slug: normalizeSlug(data.name),
          address: data.address,
          ...(data.logo ? { installLogo: data.logo } : {}),
          ...(data.industry ? { industry: data.industry } : {}),
          ...(country.success ? { country: country.data } : {}),
          ...(currency.success ? { currency: currency.data } : {}),
          ...(data.schedule
            ? { installSchedule: data.schedule, importSchedulePending: true }
            : {}),
          ...(data.services.length
            ? {
                importServicesPending: true,
                installServices: data.services.map((service) => ({
                  clientId: newInstallServiceClientId(),
                  name: service.name,
                  description: service.description,
                  group: service.group,
                  duration: service.duration,
                  price:
                    service.price === undefined ? "" : String(service.price),
                  pricePerHour: "",
                  priceType: "fixed" as const,
                  source: "custom" as const,
                })),
              }
            : {}),
        };
      });

      setResult("success");
      setDialogOpen(false);
    } catch {
      setResult("unavailable");
    } finally {
      setLoading(false);
    }
  }

  function next() {
    setStep(1);
    setP((prev) => ({ ...prev, step: 1 }));
  }

  function discardImport() {
    setP(discardInstallImport);

    setUrl("");
    setResult(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">{t("wizard.import.title")}</h2>
        <p className="text-base text-muted-foreground">
          {t("wizard.import.subtitle")}
        </p>
        <p className="mt-2 text-base text-muted-foreground">
          {t("wizard.import.customersLater")}
        </p>
      </div>
      <div className="flex min-h-64 flex-col items-center justify-center gap-5 rounded-xl border bg-background px-6 py-10 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Download className="size-6" />
        </div>
        <p className="max-w-md text-base text-muted-foreground">
          {t("wizard.import.chooseProvider")}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {providers.map((item) => (
            <Button
              key={item.id}
              type="button"
              className={`min-w-56 ${item.color}`}
              disabled={loading}
              onClick={() => {
                setProvider(item.id);
                setUrl("");
                setResult(null);
                setDialogOpen(true);
              }}
            >
              {t("wizard.import.action", { provider: item.name })}
            </Button>
          ))}
        </div>
      </div>
      {imported && p.importSummary ? (
        <div className="overflow-hidden rounded-xl border border-emerald-200 bg-background dark:border-emerald-900">
          <div role="status" className="flex items-start gap-4 p-5 sm:p-6">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
              <CheckCircle2 className="size-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-4">
              <div className="space-y-1">
                <h3 className="font-semibold">
                  {t("wizard.import.successTitle")}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t("wizard.import.review")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-2 rounded-md bg-muted/70 px-3 py-2 text-sm">
                  <ListChecks className="size-4 text-muted-foreground" />
                  <span className="font-semibold">
                    {p.importSummary.services}
                  </span>{" "}
                  {t("wizard.import.servicesImported")}
                </div>
                {p.importSummary.photos > 0 ? (
                  <div className="flex items-center gap-2 rounded-md bg-muted/70 px-3 py-2 text-sm">
                    <Images className="size-4 text-muted-foreground" />
                    <span className="font-semibold">
                      {p.importSummary.photos}
                    </span>{" "}
                    {t("wizard.import.photosImported")}
                  </div>
                ) : null}
              </div>
              {p.importSummary.photosFailed > 0 ? (
                <p className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                  {t("wizard.import.photosFailed")}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/20 px-5 py-3 sm:px-6">
            <p className="text-xs text-muted-foreground">
              {t("wizard.import.discardHint")}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={discardImport}
              disabled={loading}
            >
              <RotateCcw className="size-4" />
              {t("wizard.import.discard")}
            </Button>
          </div>
        </div>
      ) : null}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!loading) setDialogOpen(open);
        }}
        dismissible={!loading}
      >
        <DialogContent noClose={loading}>
          <DialogHeader>
            <DialogTitle>
              {t("wizard.import.action", { provider: selected.name })}
            </DialogTitle>
            <DialogDescription>
              {t("wizard.import.dialogDescription", {
                provider: selected.name,
              })}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void runImport();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="provider-url">
                {t("wizard.import.url", { provider: selected.name })}
              </Label>
              <Input
                id="provider-url"
                type="url"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  setResult(null);
                }}
                placeholder={selected.placeholder}
                disabled={loading}
              />
            </div>
            {result === "invalid_url" || result === "unavailable" ? (
              <p role="alert" className="text-sm text-destructive">
                {t(
                  result === "invalid_url"
                    ? "wizard.import.invalidUrl"
                    : "wizard.import.unavailable",
                  { provider: selected.name },
                )}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={() => setDialogOpen(false)}
              >
                {t("wizard.common.cancel")}
              </Button>
              <Button type="submit" disabled={loading || !url.trim()}>
                {loading ? <Spinner /> : null}
                {t("wizard.import.action", { provider: selected.name })}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <div className="flex justify-between gap-3">
        {!imported ? (
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={next}
          >
            {t("wizard.import.skip")}
          </Button>
        ) : (
          <span />
        )}
        <Button type="button" disabled={loading || !imported} onClick={next}>
          {t("wizard.common.continue")}
        </Button>
      </div>
    </div>
  );
}
