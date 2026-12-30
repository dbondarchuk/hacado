"use client";

import { avoInsights } from "@hacado/api-sdk/admin/avo-insights";
import { useI18n } from "@hacado/i18n/client";
import {
  insightCategories,
  type AvoInsightDetector,
  type InsightSettings,
} from "@hacado/types/avo-insights";
import { DataTableToolbar } from "@hacado/ui-admin/data-table";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import { Alert, AlertDescription, AlertTitle } from "@hacado/ui/alert";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@hacado/ui/form";
import { Input } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupAddonClasses,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toastPromise } from "@hacado/ui/sonner";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { UseFormReturn, useForm } from "react-hook-form";

const occasions = [
  "new-year",
  "valentine",
  "mothers-day",
  "fathers-day",
  "national-day",
  "thanksgiving",
  "halloween",
  "christmas",
];

type SettingsDetector = Pick<
  AvoInsightDetector,
  "id" | "label" | "appName" | "appDisplayName" | "category"
>;

export function AvoInsightsSettingsForm({
  initial,
  regional,
  detectors,
}: {
  initial: InsightSettings;
  regional: Array<{ id: string; name: string }>;
  detectors: SettingsDetector[];
}) {
  const t = useI18n("admin");
  const tUi = useI18n("ui");
  const tAll = useI18n();
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("all");
  const label = (key: string, params?: Record<string, unknown>) =>
    t(("avoInsights." + key) as never, params) as string;

  const form = useForm<InsightSettings>({
    defaultValues: initial,
    mode: "all",
  });

  const detectorName = (detector: SettingsDetector) =>
    detector.label ? tAll(detector.label) : detector.id;

  const appSources = useMemo(
    () =>
      new Map(
        detectors
          .filter((detector) => detector.appName)
          .map((detector) => [
            detector.appName!,
            detector.appDisplayName
              ? tAll(detector.appDisplayName)
              : detector.appName!,
          ]),
      ),
    [detectors, tAll],
  );

  const insightSettings = form.watch("insights") ?? {};
  const insightsEnabled = form.watch("enabled");
  const busy = form.formState.isSubmitting;
  const router = useRouter();

  const filtered = useMemo(() => {
    const query = search.toLowerCase().trim();

    return detectors.filter((detector) => {
      if (
        source !== "all" &&
        source !== (detector.appName ? `app:${detector.appName}` : "core")
      ) {
        return false;
      }

      if (!query) return true;

      const name = detector.label ? tAll(detector.label) : detector.id;
      const sourceName = detector.appDisplayName
        ? tAll(detector.appDisplayName)
        : (detector.appName ?? label("core"));

      return [detector.id, name, sourceName]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [detectors, search, source, tAll, t]);

  const groups = useMemo(() => {
    const core = filtered.filter((detector) => !detector.appName);
    const apps = [...appSources.keys()]
      .map((name) => ({
        key: `app:${name}`,
        title: appSources.get(name)!,
        items: filtered.filter((detector) => detector.appName === name),
      }))
      .filter((group) => group.items.length);

    return [
      ...(core.length
        ? [{ key: "core", title: label("core"), items: core }]
        : []),
      ...apps,
    ];
  }, [appSources, filtered, t]);

  const enabledCount = detectors.filter(
    (detector) => !insightSettings[detector.id]?.disable,
  ).length;

  const onSubmit = async (settings: InsightSettings) => {
    form.clearErrors("root.serverError");
    try {
      await toastPromise(avoInsights.settings(settings), {
        success: label("settingsSaved"),
        error: label("error"),
      });

      window.dispatchEvent(new Event("avo-insights-changed"));
      router.refresh();
    } catch {
      form.setError("root.serverError", { message: label("error") });
    }
  };

  return (
    <Form {...form}>
      <form
        className="flex flex-col gap-6"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <FormField
          control={form.control}
          name="enabled"
          render={({ field }) => (
            <SwitchCardFormItem
              label={label("enabled")}
              description={label("enabledDescription")}
              checked={field.value}
              disabled={busy}
              onCheckedChange={field.onChange}
            />
          )}
        />
        {!insightsEnabled ? (
          <Alert>
            <AlertTitle>{label("disabledTitle")}</AlertTitle>
            <AlertDescription>{label("disabledDescription")}</AlertDescription>
          </Alert>
        ) : null}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-medium">{label("typesTitle")}</h2>
              <p className="text-sm text-muted-foreground">
                {label("typesDescription")}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              {label("enabledCount", {
                enabled: enabledCount,
                total: detectors.length,
              })}
            </p>
          </div>
          <DataTableToolbar className="flex-wrap [&>div]:flex-wrap">
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={label("searchInsights")}
              aria-label={label("searchInsights")}
              className="min-w-0 flex-1"
            />
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger
                className="w-full sm:w-64"
                aria-label={label("filterSource")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{label("allSources")}</SelectItem>
                <SelectItem value="core">{label("core")}</SelectItem>
                {[...appSources].map(([name, displayName]) => (
                  <SelectItem key={name} value={`app:${name}`}>
                    {displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DataTableToolbar>
          {groups.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              {label("noMatchingInsights")}
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.key} className="flex flex-col gap-3">
                <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {group.title}
                </h3>
                {categorySections(group.items).map((section) => (
                  <div key={section.category} className="flex flex-col gap-3">
                    {section.category !== "other" &&
                    group.items.some(
                      (detector) => detector.category !== section.category,
                    ) ? (
                      <p className="text-sm font-medium">
                        {label("categories." + section.category)}
                      </p>
                    ) : null}
                    <div className="grid gap-3 lg:grid-cols-2">
                      {section.items.map((detector) => (
                        <DetectorSettings
                          key={detector.id}
                          detector={detector}
                          name={detectorName(detector)}
                          form={form}
                          insightSettings={insightSettings}
                          disabled={busy}
                          regional={regional}
                          label={label}
                          daysLabel={tUi("durationInput.days")}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </section>
        <SaveButton
          form={form}
          disabled={busy}
          isLoading={busy}
          text={label("saveSettings")}
        />
      </form>
    </Form>
  );
}

function categorySections(items: SettingsDetector[]) {
  const order = [...insightCategories, undefined];
  return order
    .map((category) => ({
      category: category ?? "other",
      items: items.filter((item) =>
        category ? item.category === category : !item.category,
      ),
    }))
    .filter((section) => section.items.length);
}

function DetectorSettings({
  detector,
  name,
  form,
  insightSettings,
  disabled,
  regional,
  label,
  daysLabel,
}: {
  detector: SettingsDetector;
  name: string;
  form: UseFormReturn<InsightSettings>;
  insightSettings: InsightSettings["insights"];
  disabled: boolean;
  regional: Array<{ id: string; name: string }>;
  label: (key: string) => string;
  daysLabel: string;
}) {
  const enabled = !insightSettings[detector.id]?.disable;
  const seasonal = detector.id === "seasonal";

  return (
    <SwitchCardFormItem
      alwaysItemsStart={seasonal}
      className={seasonal && enabled ? "h-full lg:col-span-2" : "h-full"}
      label={name}
      checked={enabled}
      disabled={disabled}
      onCheckedChange={(checked) =>
        form.setValue(
          "insights",
          {
            ...insightSettings,
            [detector.id]: {
              ...insightSettings[detector.id],
              disable: !checked,
            },
          },
          { shouldDirty: true },
        )
      }
    >
      {seasonal && enabled ? (
        <div className="space-y-6">
          <FormField
            control={form.control}
            name="insights.seasonal.leadDays"
            rules={{
              required: true,
              min: 7,
              max: 60,
              validate: Number.isInteger,
            }}
            render={({ field }) => (
              <FormItem className="max-w-xs">
                <FormLabel>{label("leadDays")}</FormLabel>
                <FormControl>
                  <InputGroup>
                    <InputGroupInput>
                      <Input
                        {...field}
                        value={Number.isNaN(field.value) ? "" : field.value}
                        type="number"
                        required
                        min={7}
                        max={60}
                        step={1}
                        disabled={disabled}
                        className={InputGroupInputClasses()}
                        onChange={(event) =>
                          field.onChange(event.target.valueAsNumber)
                        }
                      />
                    </InputGroupInput>
                    <InputGroupAddon className={InputGroupAddonClasses()}>
                      {daysLabel}
                    </InputGroupAddon>
                  </InputGroup>
                </FormControl>
                <FormDescription>{label("leadDaysHint")}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <fieldset className="space-y-3">
            <legend className="mb-3 text-sm font-medium">
              {label("occasionsTitle")}
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {occasions.map((id) => (
                <FormField
                  key={id}
                  control={form.control}
                  name="insights.seasonal.disabledOccasions"
                  render={({ field }) => (
                    <SwitchCardFormItem
                      label={label("occasions." + id)}
                      checked={!field.value.includes(id)}
                      disabled={disabled}
                      onCheckedChange={(checked) =>
                        field.onChange(
                          checked
                            ? field.value.filter((value) => value !== id)
                            : [...new Set([...field.value, id])],
                        )
                      }
                    />
                  )}
                />
              ))}
            </div>
          </fieldset>
          {!!regional.length && (
            <fieldset className="space-y-3 border-t pt-5">
              <legend className="text-sm font-medium">
                {label("regionalTitle")}
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {regional.map((option) => (
                  <FormField
                    key={option.id}
                    control={form.control}
                    name="insights.seasonal.regionalOccasions"
                    render={({ field }) => (
                      <SwitchCardFormItem
                        label={option.name}
                        checked={field.value.includes(option.id)}
                        disabled={disabled}
                        onCheckedChange={(checked) =>
                          field.onChange(
                            checked
                              ? [...new Set([...field.value, option.id])]
                              : field.value.filter(
                                  (value) => value !== option.id,
                                ),
                          )
                        }
                      />
                    )}
                  />
                ))}
              </div>
            </fieldset>
          )}
        </div>
      ) : null}
    </SwitchCardFormItem>
  );
}
