"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n, useLocale } from "@hacado/i18n/client";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { cn } from "@hacado/ui/cn";
import { Combobox } from "@hacado/ui/combobox";
import { Label } from "@hacado/ui/label";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { Switch } from "@hacado/ui/switch";
import { ArrowLeft, ArrowRight, X, type LucideIcon } from "lucide-react";
import React from "react";
import type { GbpCategory, ListingDiffRow, ListingField } from "../models";
import {
  regularHoursDisplayLines,
  specialHoursDisplayLines,
  type HoursDisplayLine,
} from "../service/listing-hours";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

const PRIMARY_FIELDS: ListingField[] = ["name", "address", "categories"];

type AppSettings = {
  primaryCategory?: GbpCategory;
  additionalCategories?: GbpCategory[];
  suggestedCategoryQuery?: string;
};

function categoryLabel(category: GbpCategory): string {
  return category.displayName || category.name;
}

function selectableFields(rows: ListingDiffRow[]): ListingField[] {
  return rows
    .filter((row) => !row.same && !row.blocked)
    .map((row) => row.field);
}

function listingValueParts(value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed) return [];

  return [trimmed];
}

export const GoogleBusinessProfileListingPanel: React.FC<{
  appId: string;
}> = ({ appId }) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const locale = useLocale();
  const [isBusy, setIsBusy] = React.useState(false);
  const [categories, setCategories] = React.useState<GbpCategory[]>([]);
  const [primaryCategory, setPrimaryCategory] = React.useState("");
  const [additionalCategories, setAdditionalCategories] = React.useState<
    GbpCategory[]
  >([]);

  const [suggestedCategoryQuery, setSuggestedCategoryQuery] =
    React.useState("");

  const [diff, setDiff] = React.useState<ListingDiffRow[]>([]);
  const [selectedFields, setSelectedFields] = React.useState<ListingField[]>(
    [],
  );

  const [confirmPrimary, setConfirmPrimary] = React.useState(false);

  const fieldLabels: Record<ListingField, string> = {
    name: t("form.fields.name"),
    phone: t("form.fields.phone"),
    address: t("form.fields.address"),
    description: t("form.fields.description"),
    website: t("form.fields.website"),
    appointmentUrl: t("form.fields.appointmentUrl"),
    categories: t("form.fields.categories"),
    regularHours: t("form.fields.regularHours"),
    specialHours: t("form.fields.specialHours"),
  };

  React.useEffect(() => {
    const load = async () => {
      setIsBusy(true);
      try {
        const [categoryList, listingDiff, settings] = await Promise.all([
          appsApi.callAdminApp<GbpCategory[]>(appId, "categories", {
            method: "GET",
            cache: "default",
          }),
          appsApi.callAdminApp<ListingDiffRow[]>(appId, "diff", {
            method: "GET",
            cache: "default",
          }),
          appsApi.callAdminApp<AppSettings>(appId, "settings", {
            method: "GET",
            cache: "default",
          }),
        ]);

        setCategories(categoryList ?? []);
        setDiff(listingDiff ?? []);
        setSelectedFields(selectableFields(listingDiff ?? []));
        setPrimaryCategory(settings?.primaryCategory?.name ?? "");
        setAdditionalCategories(settings?.additionalCategories ?? []);
        setSuggestedCategoryQuery(settings?.suggestedCategoryQuery ?? "");
      } catch (error) {
        console.error(error);
        toast.error(t("toast.request_error"));
      } finally {
        setIsBusy(false);
      }
    };

    void load();
  }, [appId]);

  const saveCategories = async (
    primaryName: string,
    additional: GbpCategory[],
  ) => {
    const category = categories.find((item) => item.name === primaryName);
    if (!category) return;

    setPrimaryCategory(primaryName);
    setAdditionalCategories(additional);
    await appsApi.callAdminApp(appId, "categories", {
      method: "PUT",
      data: { primaryCategory: category, additionalCategories: additional },
    });
  };

  const runAction = async (path: "import" | "push") => {
    const fields =
      path === "import"
        ? selectedFields.filter(
            (field) => !diff.find((row) => row.field === field)?.blocked,
          )
        : selectedFields;

    if (fields.length === 0) {
      toast.error(
        selectedFields.length > 0
          ? t("form.weeklyScheduleRequired")
          : t("form.listing.noSelection"),
      );

      return;
    }

    setIsBusy(true);
    try {
      await toastPromise(
        appsApi.callAdminApp(appId, path, {
          method: "POST",
          data: { fields, confirmPrimary },
        }),
        {
          success: t("toast.changes_saved"),
          error: t("toast.request_error"),
        },
      );

      const listingDiff = await appsApi.callAdminApp<ListingDiffRow[]>(
        appId,
        "diff",
        { method: "GET" },
      );

      setDiff(listingDiff ?? []);
      setSelectedFields(selectableFields(listingDiff ?? []));
      setConfirmPrimary(false);
    } finally {
      setIsBusy(false);
    }
  };

  const suggestedCategories = suggestedCategoryQuery
    ? categories.filter((category) =>
        categoryLabel(category)
          .toLowerCase()
          .includes(suggestedCategoryQuery.toLowerCase()),
      )
    : [];

  const differingCount = diff.filter((row) => !row.same).length;
  const orderedDiff = [...diff].sort((a, b) => Number(a.same) - Number(b.same));
  const selectable = selectableFields(diff);
  const needsConfirm = selectedFields.some((field) =>
    PRIMARY_FIELDS.includes(field),
  );

  if (isBusy && diff.length === 0 && categories.length === 0) {
    return (
      <div className="flex justify-center py-8">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {categories.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-4">
          <div className="space-y-1">
            <h3 className="text-sm font-medium">
              {t("form.listing.categoriesTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("form.listing.categoriesHint")}
            </p>
            {suggestedCategoryQuery ? (
              <p className="text-xs text-muted-foreground">
                {t("form.primaryCategory.hint", {
                  industry: suggestedCategoryQuery,
                })}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label>{t("form.primaryCategory.label")}</Label>
            <Combobox
              values={categories.map((category) => ({
                value: category.name,
                label: categoryLabel(category),
              }))}
              disabled={isBusy}
              className="flex w-full font-normal text-base"
              searchLabel={t("form.primaryCategory.searchLabel")}
              value={primaryCategory}
              onItemSelect={(value) => {
                void saveCategories(value, additionalCategories);
              }}
            />
            {suggestedCategories[0] && !primaryCategory ? (
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() =>
                  void saveCategories(
                    suggestedCategories[0]!.name,
                    additionalCategories,
                  )
                }
              >
                {t("form.primaryCategory.useSuggested", {
                  category: categoryLabel(suggestedCategories[0]!),
                })}
              </Button>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label>{t("form.additionalCategories.label")}</Label>
            <Combobox
              values={categories
                .filter(
                  (category) =>
                    category.name !== primaryCategory &&
                    !additionalCategories.some(
                      (item) => item.name === category.name,
                    ),
                )
                .map((category) => ({
                  value: category.name,
                  label: categoryLabel(category),
                }))}
              disabled={isBusy || !primaryCategory}
              className="flex w-full font-normal text-base"
              searchLabel={t("form.additionalCategories.searchLabel")}
              value=""
              onItemSelect={(value) => {
                const category = categories.find((item) => item.name === value);
                if (!category) return;

                void saveCategories(primaryCategory, [
                  ...additionalCategories,
                  category,
                ]);
              }}
            />
            {additionalCategories.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {additionalCategories.map((category) => (
                  <Badge
                    key={category.name}
                    variant="secondary"
                    size="sm"
                    className="gap-1 pr-1"
                  >
                    {categoryLabel(category)}
                    <button
                      type="button"
                      className="rounded-full p-0.5 hover:bg-foreground/10"
                      aria-label={t("form.listing.removeCategory", {
                        category: categoryLabel(category),
                      })}
                      onClick={() =>
                        void saveCategories(
                          primaryCategory,
                          additionalCategories.filter(
                            (item) => item.name !== category.name,
                          ),
                        )
                      }
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
      {diff.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <h3 className="text-sm font-medium">
                {t("form.listing.comparisonTitle")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("form.listing.comparisonHint")}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {differingCount > 0 ? (
                <Badge variant="warning" size="sm">
                  {t("form.listing.differCount", {
                    count: String(differingCount),
                  })}
                </Badge>
              ) : (
                <Badge variant="success" size="sm">
                  {t("form.listing.allMatch")}
                </Badge>
              )}
              {differingCount > 0 ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isBusy || selectable.length === 0}
                    onClick={() => setSelectedFields(selectable)}
                  >
                    {t("form.listing.selectDifferent")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isBusy || selectedFields.length === 0}
                    onClick={() => setSelectedFields([])}
                  >
                    {t("form.listing.clearSelection")}
                  </Button>
                </>
              ) : null}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {orderedDiff.map((row) => (
              <ListingDiffCard
                key={row.field}
                row={row}
                label={fieldLabels[row.field]}
                selected={selectedFields.includes(row.field)}
                isPrimary={PRIMARY_FIELDS.includes(row.field)}
                disabled={isBusy}
                missingLabel={t("form.listing.missing")}
                closedLabel={t("form.listing.closed")}
                locale={locale}
                hacadoLabel={t("form.hacado")}
                googleLabel={t("form.google")}
                matchLabel={t("form.listing.statusMatch")}
                differentLabel={t("form.listing.statusDifferent")}
                blockedLabel={t("form.listing.statusBlocked")}
                primaryLabel={t("form.listing.primaryBadge")}
                blockedHint={
                  row.blocked ? t("form.weeklyScheduleRequired") : undefined
                }
                onSelectedChange={(checked) => {
                  setSelectedFields((current) =>
                    checked
                      ? [...current, row.field]
                      : current.filter((field) => field !== row.field),
                  );
                }}
              />
            ))}
          </div>
          {differingCount > 0 ? (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ListingActionCard
                  icon={ArrowLeft}
                  title={t("form.listing.importTitle")}
                  description={t("form.listing.importDescription")}
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      disabled={isBusy || selectedFields.length === 0}
                      onClick={() => void runAction("import")}
                    >
                      <ArrowLeft />
                      {t("form.import")}
                    </Button>
                  }
                />
                <ListingActionCard
                  icon={ArrowRight}
                  title={t("form.listing.pushTitle")}
                  description={t("form.listing.pushDescription")}
                  action={
                    <Button
                      type="button"
                      className="w-full"
                      disabled={
                        isBusy ||
                        selectedFields.length === 0 ||
                        (needsConfirm && !confirmPrimary)
                      }
                      onClick={() => void runAction("push")}
                    >
                      <ArrowRight />
                      {t("form.push")}
                    </Button>
                  }
                >
                  {needsConfirm ? (
                    <label className="flex items-start gap-2 text-sm cursor-pointer">
                      <Checkbox
                        className="mt-0.5"
                        checked={confirmPrimary}
                        onCheckedChange={(checked) =>
                          setConfirmPrimary(checked === true)
                        }
                      />
                      {t("form.confirmPrimary")}
                    </label>
                  ) : null}
                </ListingActionCard>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("form.primaryFieldsDisclaimer")}
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t("form.primaryFieldsDisclaimer")}
            </p>
          )}
        </section>
      )}
    </div>
  );
};

function ListingActionCard({
  icon: Icon,
  title,
  description,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col gap-3 rounded-lg border bg-background p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/5 text-primary">
          <Icon className="size-4" strokeWidth={1.5} />
        </div>
        <div className="min-w-0 space-y-1">
          <h4 className="text-sm font-medium">{title}</h4>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
      <div className="mt-auto">{action}</div>
    </div>
  );
}

function ListingDiffCard({
  row,
  label,
  selected,
  isPrimary,
  disabled,
  missingLabel,
  closedLabel,
  locale,
  hacadoLabel,
  googleLabel,
  matchLabel,
  differentLabel,
  blockedLabel,
  primaryLabel,
  blockedHint,
  onSelectedChange,
}: {
  row: ListingDiffRow;
  label: string;
  selected: boolean;
  isPrimary: boolean;
  disabled: boolean;
  missingLabel: string;
  closedLabel: string;
  locale: string;
  hacadoLabel: string;
  googleLabel: string;
  matchLabel: string;
  differentLabel: string;
  blockedLabel: string;
  primaryLabel: string;
  blockedHint?: string;
  onSelectedChange: (checked: boolean) => void;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border bg-background p-4",
        row.same && "bg-muted/20",
        !row.same && "border-amber-200/80",
      )}
    >
      <div className="flex min-w-0 w-full flex-row items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{label}</span>
            {row.same ? (
              <Badge variant="success" size="xs">
                {matchLabel}
              </Badge>
            ) : row.blocked ? (
              <Badge variant="secondary" size="xs">
                {blockedLabel}
              </Badge>
            ) : (
              <Badge variant="warning" size="xs">
                {differentLabel}
              </Badge>
            )}
            {isPrimary ? (
              <Badge variant="outline" size="xs">
                {primaryLabel}
              </Badge>
            ) : null}
          </div>
          {blockedHint ? (
            <p className="text-sm text-muted-foreground">{blockedHint}</p>
          ) : null}
        </div>
        <Switch
          checked={selected}
          disabled={disabled || row.same}
          onCheckedChange={onSelectedChange}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ListingValueColumn
          label={hacadoLabel}
          field={row.field}
          value={row.hacado}
          missingLabel={missingLabel}
          closedLabel={closedLabel}
          locale={locale}
          highlight={!row.same}
        />
        <ListingValueColumn
          label={googleLabel}
          field={row.field}
          value={row.google}
          missingLabel={missingLabel}
          closedLabel={closedLabel}
          locale={locale}
          highlight={!row.same}
        />
      </div>
    </div>
  );
}

function ListingValueColumn({
  label,
  field,
  value,
  missingLabel,
  closedLabel,
  locale,
  highlight,
}: {
  label: string;
  field: ListingField;
  value: string;
  missingLabel: string;
  closedLabel: string;
  locale: string;
  highlight: boolean;
}) {
  const hoursLines =
    field === "regularHours"
      ? regularHoursDisplayLines(value, locale, closedLabel)
      : field === "specialHours"
        ? specialHoursDisplayLines(value, locale, closedLabel)
        : undefined;

  const parts = listingValueParts(value);

  return (
    <div className="min-w-0 rounded-xl bg-muted/40 px-3 py-2">
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </p>
      {hoursLines ? (
        <HoursLines
          lines={hoursLines}
          highlight={highlight}
          missingLabel={missingLabel}
        />
      ) : parts.length === 0 ? (
        <p className="mt-1 text-sm italic text-muted-foreground">
          {missingLabel}
        </p>
      ) : (
        <p
          className={cn(
            "mt-1 wrap-anywhere text-sm",
            highlight ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {parts[0]}
        </p>
      )}
    </div>
  );
}

function HoursLines({
  lines,
  highlight,
  missingLabel,
}: {
  lines: HoursDisplayLine[];
  highlight: boolean;
  missingLabel: string;
}) {
  if (lines.length === 0) {
    return (
      <p className="mt-1 text-sm italic text-muted-foreground">
        {missingLabel}
      </p>
    );
  }

  return (
    <dl
      className={cn(
        "mt-1 space-y-1 text-sm",
        highlight ? "text-foreground" : "text-muted-foreground",
      )}
    >
      {lines.map((line) => (
        <div
          key={`${line.label}-${line.value}`}
          className="flex items-baseline justify-between gap-3"
        >
          {line.label ? (
            <dt className="shrink-0 font-medium text-muted-foreground">
              {line.label}
            </dt>
          ) : null}
          <dd className="min-w-0 text-right wrap-anywhere">{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}
