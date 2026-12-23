"use client";

import {
  getInstallServiceOptionSnapshot,
  replaceServices,
} from "@/components/install/actions";
import {
  catalogProfessionLabelKey,
  catalogServiceDescriptionKey,
  catalogServiceNameKey,
  catalogTagLabelKey,
  getCatalogProfession,
  getProfessionIds,
  INSTALL_CATEGORY_IDS,
  professionMatchesSearch,
} from "@/components/install/catalog";
import {
  defaultDurationFromTemplate,
  defaultPriceFromTemplate,
  newInstallServiceClientId,
} from "@/components/install/constants";
import { useInstallWizard } from "@/components/install/install-wizard-context";
import {
  getInstallServiceIssues,
  type InstallServiceIssue,
} from "@/components/install/service-validation";
import type { InstallServiceDraftItem } from "@/components/install/types";
import { useI18n, type Language } from "@hacado/i18n/client";
import type { Currency } from "@hacado/types/utils";
import { CurrencySymbolMap } from "@hacado/types/utils";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { DurationInput } from "@hacado/ui/duration-input";
import { Input } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupAddonClasses,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import { Label } from "@hacado/ui/label";
import { Markdown } from "@hacado/ui/markdown";
import { RadioGroup, RadioGroupItem } from "@hacado/ui/radio-group";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogDescription as DialogDescription,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
} from "@hacado/ui/responsive-dialog";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { formatAmountWithCurrency } from "@hacado/utils/currency";
import { durationToTime } from "@hacado/utils/time";
import { AlertCircle, ArrowLeft, Plus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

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

function ServiceTemplateDialog({
  open,
  onOpenChange,
  onPickTemplate,
  language,
  currency,
  preferredCategoryId,
  onSelectionClose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPickTemplate: (draft: Omit<InstallServiceDraftItem, "clientId">) => void;
  language: Language;
  currency: Currency;
  preferredCategoryId?: string;
  onSelectionClose: () => void;
}) {
  const t = useI18n("install");
  const tAdmin = useI18n("admin");
  const tAny = t as any;
  const [search, setSearch] = useState("");
  const [pickCategory, setPickCategory] = useState<string | null>(null);
  const [pickProfession, setPickProfession] = useState<string | null>(null);
  const selectedTemplate = useRef(false);

  useEffect(() => {
    if (!open) return;

    setSearch("");
    setPickCategory(null);
    setPickProfession(null);
  }, [open]);

  const allProfessions = useMemo(() => {
    return INSTALL_CATEGORY_IDS.flatMap((categoryId) => {
      return getProfessionIds(categoryId).map((professionId) => ({
        categoryId,
        professionId,
      }));
    });
  }, []);

  const query = search.trim();
  const matchedProfessions = useMemo(() => {
    if (!query) return allProfessions;

    return allProfessions.filter((prof) =>
      professionMatchesSearch(tAny, prof.categoryId, prof.professionId, query),
    );
  }, [allProfessions, query, tAny]);

  const shownProfessions = useMemo(() => {
    if (query) return matchedProfessions.slice(0, 6);

    if (preferredCategoryId) {
      const preferred = allProfessions.filter(
        (prof) => prof.categoryId === preferredCategoryId,
      );

      if (preferred.length) return preferred.slice(0, 6);
    }

    return allProfessions.slice(0, 4);
  }, [allProfessions, matchedProfessions, preferredCategoryId, query]);

  const totalMatches = matchedProfessions.length;

  const professionDef =
    pickCategory && pickProfession
      ? getCatalogProfession(pickCategory, pickProfession)
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[min(90vh,40rem)] overflow-y-auto sm:max-w-lg"
        onCloseAutoFocus={(event) => {
          if (!selectedTemplate.current) return;

          event.preventDefault();
          selectedTemplate.current = false;
          onSelectionClose();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("wizard.service.addDialogTitle")}</DialogTitle>
          <DialogDescription>
            {t("wizard.service.addTemplateHint")}
          </DialogDescription>
        </DialogHeader>

        <div
          className={cn(
            "space-y-2",
            !!pickProfession && !!pickCategory && "hidden",
          )}
        >
          <Label htmlFor="install-template-search">
            {t("wizard.service.searchProfessions")}
          </Label>
          <Input
            id="install-template-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("wizard.service.searchPlaceholder")}
          />
        </div>

        {!pickProfession || !pickCategory ? (
          <div className="space-y-2">
            <Label>{t("wizard.service.professionLabel")}</Label>
            <div className="grid max-h-[min(40vh,16rem)] gap-2 overflow-y-auto sm:grid-cols-2">
              {shownProfessions.map((prof) => {
                const profDef = getCatalogProfession(
                  prof.categoryId,
                  prof.professionId,
                );

                return (
                  <button
                    key={`${prof.categoryId}:${prof.professionId}`}
                    type="button"
                    className="rounded-lg border p-3 text-left text-base transition-colors hover:border-muted-foreground/30"
                    onClick={() => {
                      setPickCategory(prof.categoryId);
                      setPickProfession(prof.professionId);
                    }}
                  >
                    <span className="font-medium">
                      {tAny(
                        catalogProfessionLabelKey(
                          prof.categoryId,
                          prof.professionId,
                        ),
                      )}
                    </span>
                    {profDef?.tags?.length ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {profDef.tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="outline"
                            className="text-[12px] font-normal"
                          >
                            {tAny(catalogTagLabelKey(tag))}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
            {query && totalMatches === 0 ? (
              <p className="text-base text-muted-foreground">
                {t("wizard.service.noProfessionsMatch")}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2"
                title={t("wizard.service.backToProfessions")}
                onClick={() => {
                  setPickCategory(null);
                  setPickProfession(null);
                }}
              >
                <ArrowLeft />
              </Button>
              <span className="text-base text-muted-foreground">
                {tAny(catalogProfessionLabelKey(pickCategory, pickProfession))}
              </span>
            </div>
            <Label>{t("wizard.service.pickMain")}</Label>
            <div className="flex max-h-[min(40vh,16rem)] flex-col gap-2 overflow-y-auto">
              {(professionDef?.services ?? []).map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  className="flex flex-col gap-1 rounded-lg border p-3 text-left hover:border-muted-foreground/30"
                  onClick={() => {
                    const name = tAny(
                      catalogServiceNameKey(
                        pickCategory,
                        pickProfession,
                        svc.id,
                      ),
                    ).slice(0, 256);

                    const description = tAny(
                      catalogServiceDescriptionKey(
                        pickCategory,
                        pickProfession,
                        svc.id,
                      ),
                    ).slice(0, 1024);

                    selectedTemplate.current = true;
                    onPickTemplate({
                      name,
                      description,
                      duration: defaultDurationFromTemplate(svc.durations),
                      price: defaultPriceFromTemplate(svc.prices ?? []),
                      pricePerHour: "",
                      priceType: "fixed",
                      source: "template",
                      businessCategory: pickCategory,
                      professionId: pickProfession,
                      serviceTemplateId: svc.id,
                    });

                    onOpenChange(false);
                    setPickCategory(null);
                    setPickProfession(null);
                    setSearch("");
                  }}
                >
                  <span className="font-medium">
                    {tAny(
                      catalogServiceNameKey(
                        pickCategory,
                        pickProfession,
                        svc.id,
                      ),
                    )}
                  </span>
                  <div className="prose prose-sm dark:prose-invert max-w-none text-sm text-muted-foreground">
                    <Markdown
                      prose="simple"
                      markdown={tAny(
                        catalogServiceDescriptionKey(
                          pickCategory,
                          pickProfession,
                          svc.id,
                        ),
                      )}
                    />
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {tAdmin(
                      "common.timeDuration",
                      durationToTime(svc.durations[0] ?? 60),
                    )}
                    {svc.prices?.length
                      ? ` · ${formatAmountWithCurrency(
                          Math.min(...svc.prices),
                          language,
                          currency,
                        )}`
                      : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t("wizard.common.cancel")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const issueKeys: Record<InstallServiceIssue, string> = {
  name: "wizard.service.validationName",
  description: "wizard.service.validationDescription",
  duration: "wizard.service.validationDuration",
  duplicate: "wizard.service.validationDuplicate",
};

function ServiceIssuesSummary({
  services,
  issues,
}: {
  services: InstallServiceDraftItem[];
  issues: Map<string, InstallServiceIssue[]>;
}) {
  const t = useI18n("install");
  if (!issues.size) return null;

  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 size-5 shrink-0" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-semibold">
            {t("wizard.service.validationCount", { count: issues.size })}
          </p>
          <p className="text-sm">{t("wizard.service.validationHint")}</p>
          <details className="pt-1">
            <summary className="cursor-pointer text-sm font-medium underline underline-offset-4">
              {t("wizard.service.validationShow")}
            </summary>
            <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
              {services.map((service, index) => {
                const rowIssues = issues.get(service.clientId);
                if (!rowIssues) return null;

                return (
                  <li key={service.clientId}>
                    <button
                      type="button"
                      className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-amber-900/50"
                      onClick={() => {
                        const row = document.getElementById(
                          `install-service-${service.clientId}`,
                        );

                        const first = rowIssues[0];
                        const target =
                          first === "name" || first === "duplicate"
                            ? document.getElementById(
                                `${service.clientId}-name`,
                              )
                            : first === "description"
                              ? row?.querySelector<HTMLElement>(
                                  "[data-service-description] button, [data-service-description] [contenteditable=true]",
                                )
                              : row?.querySelector<HTMLElement>(
                                  "[data-service-duration] input",
                                );

                        row?.scrollIntoView({
                          behavior: window.matchMedia(
                            "(prefers-reduced-motion: reduce)",
                          ).matches
                            ? "auto"
                            : "smooth",
                          block: "start",
                        });

                        target?.focus({ preventScroll: true });
                      }}
                    >
                      <span className="block font-medium">
                        {service.name.trim() ||
                          `${t("wizard.service.validationUnnamed")} ${index + 1}`}
                      </span>
                      <span>
                        {rowIssues
                          .map((issue) => t(issueKeys[issue]))
                          .join(" · ")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        </div>
      </div>
    </div>
  );
}

export function StepService() {
  const t = useI18n("install");
  const { p, setP, setStep } = useInstallWizard();
  const [serviceSubmitting, setServiceSubmitting] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editingDescription, setEditingDescription] = useState<string | null>(
    null,
  );

  const hydratedOptionIds = useRef(new Set<string>());
  const pendingScrollId = useRef<string | null>(null);
  const waitForDialogClose = useRef(false);

  const scrollToNewService = useCallback(() => {
    const id = pendingScrollId.current;
    if (!id) return;

    const element = document.getElementById(`install-service-${id}`);
    if (!element) return;

    pendingScrollId.current = null;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    element.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });

    element.querySelector("input")?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!waitForDialogClose.current) scrollToNewService();
  }, [p.installServices, scrollToNewService]);

  const currencySymbol = CurrencySymbolMap[p.currency] || "$";
  const serviceIssues = useMemo(
    () => getInstallServiceIssues(p.installServices),
    [p.installServices],
  );

  useEffect(() => {
    for (const row of p.installServices) {
      if (!row.optionId) continue;
      if (row.name.trim().length >= 2) {
        continue;
      }

      const oid = row.optionId;
      if (hydratedOptionIds.current.has(oid)) continue;

      hydratedOptionIds.current.add(oid);
      void (async () => {
        const res = await getInstallServiceOptionSnapshot(oid);
        if (!res.ok) return;

        setP((prev) => ({
          ...prev,
          installServices: prev.installServices.map((r) =>
            r.optionId === oid
              ? {
                  ...r,
                  name: res.data.name,
                  description: res.data.description,
                  duration: res.data.duration,
                  priceType: res.data.priceType,
                  price:
                    typeof res.data.price === "number"
                      ? String(res.data.price)
                      : r.price,
                  pricePerHour:
                    typeof res.data.pricePerHour === "number"
                      ? String(res.data.pricePerHour)
                      : r.pricePerHour,
                }
              : r,
          ),
        }));
      })();
    }
  }, [p.installServices, setP]);

  const updateRow = (
    clientId: string,
    patch: Partial<InstallServiceDraftItem>,
  ) => {
    setP((prev) => ({
      ...prev,
      installServices: prev.installServices.map((r) =>
        r.clientId === clientId ? { ...r, ...patch } : r,
      ),
    }));
  };

  const removeRow = (clientId: string) => {
    setEditingDescription((current) => (current === clientId ? null : current));
    setP((prev) => ({
      ...prev,
      installServices: prev.installServices.filter(
        (r) => r.clientId !== clientId,
      ),
    }));
  };

  const addCustomRow = () => {
    const clientId = newInstallServiceClientId();
    pendingScrollId.current = clientId;
    waitForDialogClose.current = false;
    setP((prev) => ({
      ...prev,
      installServices: [
        ...prev.installServices,
        {
          clientId,
          name: "",
          description: "",
          duration: 60,
          price: "",
          pricePerHour: "",
          priceType: "fixed",
          source: "custom",
        },
      ],
    }));

    setAddDialogOpen(false);
  };

  const onSubmitServices = async () => {
    if (!p.installServices.length) {
      toast.error(t("wizard.errors.serviceNeedOne"));
      return;
    }

    if (serviceIssues.size) {
      toast.error(t("wizard.errors.service"));
      return;
    }

    const rows = p.installServices.map((r) => {
      const priceNum = r.price.trim() ? Number(r.price) : undefined;
      const pphNum = r.pricePerHour.trim() ? Number(r.pricePerHour) : undefined;
      return {
        priceType: r.priceType,
        name: r.name.trim().slice(0, 256),
        group: r.group?.trim().slice(0, 256),
        description: r.description.trim().slice(0, 1024),
        duration: Math.max(1, Math.floor(r.duration)),
        price:
          r.priceType === "fixed" &&
          priceNum !== undefined &&
          !Number.isNaN(priceNum) &&
          priceNum >= 1
            ? priceNum
            : undefined,
        pricePerHour:
          r.priceType === "per_hour" &&
          pphNum !== undefined &&
          !Number.isNaN(pphNum) &&
          pphNum >= 1
            ? pphNum
            : undefined,
      };
    });

    for (const r of rows) {
      if (
        r.name.length < 2 ||
        (r.description.length > 0 && r.description.length < 2)
      ) {
        toast.error(t("wizard.errors.service"));
        return;
      }
    }

    const nameKeys = rows.map((r) => r.name.toLowerCase());
    if (new Set(nameKeys).size !== nameKeys.length) {
      toast.error(t("wizard.errors.serviceDuplicateName"));
      return;
    }

    setServiceSubmitting(true);
    try {
      const sr = await replaceServices(rows);
      if (!sr.ok) {
        if (sr.code === "duplicate_name") {
          toast.error(t("wizard.errors.serviceDuplicateName"));
        } else {
          toast.error(t("wizard.errors.service"));
        }

        return;
      }

      setStep(4);
      setP((prev) => ({
        ...prev,
        step: 4,
        serviceOptionId: sr.optionIds[0],
        importServicesPending: false,
        installServices: prev.installServices.map((row, i) => ({
          ...row,
          optionId: sr.optionIds[i],
        })),
      }));

      toast.success(t("wizard.service.savedAll"));
    } finally {
      setServiceSubmitting(false);
    }
  };

  const continueDisabled =
    serviceSubmitting || !p.installServices.length || serviceIssues.size > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold">
            {t("wizard.service.title")}
          </h2>
          <p className="text-base text-muted-foreground">
            {t("wizard.service.subtitle")}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addCustomRow}
            >
              {t("wizard.service.addCustom")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={t("wizard.service.addFromTemplate")}
              onClick={() => setAddDialogOpen(true)}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <ServiceTemplateDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        language={p.language}
        currency={p.currency}
        preferredCategoryId={p.businessCategory}
        onSelectionClose={() => {
          waitForDialogClose.current = false;
          requestAnimationFrame(scrollToNewService);
        }}
        onPickTemplate={(draft) => {
          const clientId = newInstallServiceClientId();
          pendingScrollId.current = clientId;
          waitForDialogClose.current = true;
          setP((prev) => ({
            ...prev,
            installServices: [
              ...prev.installServices,
              {
                clientId,
                ...draft,
              },
            ],
          }));
        }}
      />

      <ServiceIssuesSummary
        services={p.installServices}
        issues={serviceIssues}
      />

      {!p.installServices.length ? (
        <div className="rounded-lg border border-dashed bg-muted/20 px-4 py-10 text-center text-base text-muted-foreground">
          {t("wizard.service.emptyList")}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={() => setAddDialogOpen(true)}>
              {t("wizard.service.addFromTemplate")}
            </Button>
            <Button type="button" variant="secondary" onClick={addCustomRow}>
              {t("wizard.service.addCustom")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {p.installServices.map((row) => (
            <div
              key={row.clientId}
              id={`install-service-${row.clientId}`}
              className="scroll-mt-4 space-y-3 rounded-lg border bg-background/50 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {row.source === "template" ? (
                    <Badge variant="secondary">
                      {t("wizard.service.fromCatalogBadge")}
                    </Badge>
                  ) : null}
                  <span className="text-base font-medium">{row.name}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive hover:text-destructive"
                  aria-label={t("wizard.service.removeService")}
                  onClick={() => removeRow(row.clientId)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${row.clientId}-name`}>
                  {t("wizard.service.serviceNameLabel")}
                </Label>
                <Input
                  id={`${row.clientId}-name`}
                  aria-invalid={
                    serviceIssues
                      .get(row.clientId)
                      ?.some(
                        (issue) => issue === "name" || issue === "duplicate",
                      ) || undefined
                  }
                  aria-describedby={
                    serviceIssues
                      .get(row.clientId)
                      ?.some(
                        (issue) => issue === "name" || issue === "duplicate",
                      )
                      ? `${row.clientId}-name-error`
                      : undefined
                  }
                  value={row.name}
                  onChange={(e) =>
                    updateRow(row.clientId, { name: e.target.value })
                  }
                  placeholder={t("wizard.service.serviceNamePlaceholder")}
                />
                {serviceIssues
                  .get(row.clientId)
                  ?.some(
                    (issue) => issue === "name" || issue === "duplicate",
                  ) ? (
                  <p
                    id={`${row.clientId}-name-error`}
                    className="text-sm text-destructive"
                  >
                    {t(
                      issueKeys[
                        serviceIssues.get(row.clientId)!.includes("name")
                          ? "name"
                          : "duplicate"
                      ],
                    )}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${row.clientId}-group`}>
                  {t("wizard.service.groupLabel")}
                </Label>
                <Input
                  id={`${row.clientId}-group`}
                  maxLength={256}
                  value={row.group ?? ""}
                  onChange={(e) =>
                    updateRow(row.clientId, { group: e.target.value })
                  }
                  placeholder={t("wizard.service.groupPlaceholder")}
                />
              </div>
              <div className="space-y-2">
                <Label id={`${row.clientId}-description-label`}>
                  {t("wizard.service.serviceDescriptionLabel")}
                </Label>
                <div
                  role="group"
                  aria-labelledby={`${row.clientId}-description-label`}
                  aria-describedby={
                    serviceIssues.get(row.clientId)?.includes("description")
                      ? `${row.clientId}-description-error`
                      : undefined
                  }
                  data-service-description=""
                >
                  {editingDescription === row.clientId ? (
                    <MarkdownEditor
                      fixedToolbar
                      ref={focusMarkdownEditor}
                      className="w-full min-w-0 break-words whitespace-pre-wrap bg-background px-4 pt-4 pb-24"
                      aria-labelledby={`${row.clientId}-description-label`}
                      aria-invalid={
                        serviceIssues
                          .get(row.clientId)
                          ?.includes("description") || undefined
                      }
                      aria-describedby={
                        serviceIssues.get(row.clientId)?.includes("description")
                          ? `${row.clientId}-description-error`
                          : undefined
                      }
                      value={row.description}
                      onChange={(v) =>
                        updateRow(row.clientId, { description: v })
                      }
                      placeholder={t(
                        "wizard.service.serviceDescriptionPlaceholder",
                      )}
                    />
                  ) : (
                    <button
                      type="button"
                      className={cn(
                        "min-h-20 w-full rounded-md border bg-background px-4 py-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        serviceIssues
                          .get(row.clientId)
                          ?.includes("description") && "border-destructive",
                      )}
                      aria-invalid={
                        serviceIssues
                          .get(row.clientId)
                          ?.includes("description") || undefined
                      }
                      aria-label={`${t("wizard.service.serviceDescriptionLabel")} - ${row.name || t("wizard.service.serviceNameLabel")}`}
                      onClick={() => setEditingDescription(row.clientId)}
                    >
                      <span
                        className={
                          row.description
                            ? "whitespace-pre-wrap break-words"
                            : "text-muted-foreground"
                        }
                      >
                        {row.description ||
                          t("wizard.service.serviceDescriptionPlaceholder")}
                      </span>
                    </button>
                  )}
                </div>
                {serviceIssues.get(row.clientId)?.includes("description") ? (
                  <p
                    id={`${row.clientId}-description-error`}
                    className="text-sm text-destructive"
                  >
                    {t(issueKeys.description)}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label>{t("wizard.service.priceType")}</Label>
                <RadioGroup
                  value={row.priceType}
                  onValueChange={(v) =>
                    updateRow(row.clientId, {
                      priceType: v as InstallServiceDraftItem["priceType"],
                      ...(v === "fixed" ? { pricePerHour: "" } : { price: "" }),
                    })
                  }
                  className="flex flex-col gap-2 sm:flex-row sm:gap-6"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem
                      value="fixed"
                      id={`${row.clientId}-price-fixed`}
                    />
                    <Label
                      htmlFor={`${row.clientId}-price-fixed`}
                      className="cursor-pointer font-normal"
                    >
                      {t("wizard.service.priceTypeFixed")}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem
                      value="per_hour"
                      id={`${row.clientId}-price-hour`}
                    />
                    <Label
                      htmlFor={`${row.clientId}-price-hour`}
                      className="cursor-pointer font-normal"
                    >
                      {t("wizard.service.priceTypePerHour")}
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2" data-service-duration="">
                  <Label>{t("wizard.service.duration")}</Label>
                  <DurationInput
                    value={row.duration}
                    aria-invalid={
                      serviceIssues.get(row.clientId)?.includes("duration") ||
                      undefined
                    }
                    aria-describedby={
                      serviceIssues.get(row.clientId)?.includes("duration")
                        ? `${row.clientId}-duration-error`
                        : undefined
                    }
                    onChange={(value) =>
                      updateRow(row.clientId, { duration: value! })
                    }
                  />
                  {serviceIssues.get(row.clientId)?.includes("duration") ? (
                    <p
                      id={`${row.clientId}-duration-error`}
                      className="text-sm text-destructive"
                    >
                      {t(issueKeys.duration)}
                    </p>
                  ) : null}
                  {row.priceType === "per_hour" ? (
                    <p className="text-sm text-muted-foreground">
                      {t("wizard.service.perHourDurationHint")}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label>
                    {row.priceType === "fixed"
                      ? t("wizard.service.priceTotal")
                      : t("wizard.service.pricePerHourLabel")}
                  </Label>
                  <InputGroup>
                    <InputGroupAddon
                      className={InputGroupAddonClasses({
                        variant: "prefix",
                      })}
                    >
                      {currencySymbol}
                    </InputGroupAddon>
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      placeholder={t("wizard.service.priceOptional")}
                      className={InputGroupInputClasses({
                        variant: "prefix",
                      })}
                      value={
                        row.priceType === "fixed" ? row.price : row.pricePerHour
                      }
                      onChange={(e) =>
                        updateRow(
                          row.clientId,
                          row.priceType === "fixed"
                            ? { price: e.target.value }
                            : { pricePerHour: e.target.value },
                        )
                      }
                    />
                  </InputGroup>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {t("wizard.service.editLater")}
      </p>

      <ServiceIssuesSummary
        services={p.installServices}
        issues={serviceIssues}
      />

      <div className="flex flex-wrap gap-3 items-center justify-between">
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            setStep(1);
            setP((prev) => ({ ...prev, step: 1 }));
          }}
        >
          {t("wizard.common.back")}
        </Button>
        <Button
          type="button"
          onClick={() => void onSubmitServices()}
          disabled={continueDisabled}
        >
          {serviceSubmitting ? <Spinner /> : null}
          {t("wizard.common.continue")}
        </Button>
      </div>
    </div>
  );
}
