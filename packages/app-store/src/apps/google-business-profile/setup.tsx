"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { AppSetupProps, ConnectedApp } from "@hacado/types/apps";
import {
  ConnectedAppNameAndLogo,
  ConnectedAppStatusMessage,
} from "@hacado/ui-admin/connected-app-properties";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { Combobox } from "@hacado/ui/combobox";
import { Label } from "@hacado/ui/label";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { Switch } from "@hacado/ui/switch";
import React from "react";
import { GoogleBusinessProfileApp } from "./app";
import type {
  GbpCategory,
  GbpLocationListItem,
  ListingDiffRow,
  ListingField,
} from "./models";
import {
  GoogleBusinessProfileAdminAllKeys,
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "./translations/types";

const REQUIRES_LOCATION =
  "app_google-business-profile_admin.statusText.requires_location" satisfies GoogleBusinessProfileAdminAllKeys;

const PRIMARY_FIELDS: ListingField[] = ["name", "address", "categories"];

type LocationSettings = {
  accountName?: string;
  locationName?: string;
  title?: string;
};

type AppSettings = {
  autoPushHours?: boolean;
  autoPushUrls?: boolean;
  autoPushDescription?: boolean;
  primaryCategory?: GbpCategory;
  additionalCategories?: GbpCategory[];
  suggestedCategoryQuery?: string;
};

function statusTextKey(
  statusText: ConnectedApp["statusText"],
): string | undefined {
  if (typeof statusText === "string") return statusText;
  if (statusText && typeof statusText === "object" && "key" in statusText) {
    return statusText.key;
  }

  return undefined;
}

function isAwaitingLocation(app: ConnectedApp): boolean {
  return (
    app.status === "pending" &&
    statusTextKey(app.statusText) === REQUIRES_LOCATION
  );
}

function isAuthorizing(app: ConnectedApp): boolean {
  return app.status === "pending" && !isAwaitingLocation(app);
}

function canConfigure(app: ConnectedApp): boolean {
  return !isAuthorizing(app);
}

function categoryLabel(category: GbpCategory): string {
  return category.displayName || category.name;
}

export const GoogleBusinessProfileAppSetup: React.FC<AppSetupProps> = ({
  onSuccess,
  onError,
  appId: existingAppId,
}) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const [isConnecting, setIsConnecting] = React.useState(false);
  const [isBusy, setIsBusy] = React.useState(false);
  const [app, setApp] = React.useState<ConnectedApp | undefined>(undefined);
  const [timer, setTimer] = React.useState<NodeJS.Timeout>();
  const [locations, setLocations] = React.useState<GbpLocationListItem[]>([]);
  const [selectedLocation, setSelectedLocation] = React.useState("");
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
  const [autoPushHours, setAutoPushHours] = React.useState(true);
  const [autoPushUrls, setAutoPushUrls] = React.useState(true);
  const [autoPushDescription, setAutoPushDescription] = React.useState(false);

  const showConfig = !!app && canConfigure(app);
  const appId = showConfig ? (app._id ?? existingAppId) : undefined;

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
    if (!appId) return;

    const load = async () => {
      setIsBusy(true);
      try {
        const [locationList, selected, categoryList, listingDiff, settings] =
          await Promise.all([
            appsApi.callAdminApp<GbpLocationListItem[]>(appId, "locations", {
              method: "GET",
            }),
            appsApi.callAdminApp<LocationSettings>(appId, "location", {
              method: "GET",
            }),
            appsApi.callAdminApp<GbpCategory[]>(appId, "categories", {
              method: "GET",
            }),
            appsApi.callAdminApp<ListingDiffRow[]>(appId, "diff", {
              method: "GET",
            }),
            appsApi.callAdminApp<AppSettings>(appId, "settings", {
              method: "GET",
            }),
          ]);

        setLocations(locationList ?? []);
        setCategories(categoryList ?? []);
        setDiff(listingDiff ?? []);
        setSelectedFields(
          (listingDiff ?? [])
            .filter((row) => !row.same)
            .map((row) => row.field),
        );

        setAutoPushHours(settings?.autoPushHours ?? true);
        setAutoPushUrls(settings?.autoPushUrls ?? true);
        setAutoPushDescription(settings?.autoPushDescription ?? false);
        setPrimaryCategory(settings?.primaryCategory?.name ?? "");
        setAdditionalCategories(settings?.additionalCategories ?? []);
        setSuggestedCategoryQuery(settings?.suggestedCategoryQuery ?? "");

        if (selected?.locationName) {
          setSelectedLocation(selected.locationName);
        } else if (locationList?.[0]) {
          setSelectedLocation(locationList[0].locationName);
        }
      } catch (error) {
        console.error(error);
        toast.error(t("toast.location_list_error"));
      } finally {
        setIsBusy(false);
      }
    };

    void load();
  }, [appId, t]);

  const getStatus = async (id: string) => {
    const status = await appsApi.getAppStatus(id);
    setApp(() => status);

    if (isAuthorizing(status)) {
      const timeoutId = setTimeout(() => getStatus(id), 1000);
      setTimer(timeoutId);
      return;
    }

    setIsConnecting(false);
    if (status.status === "failed") {
      onSuccess(id, true);
      return;
    }

    onSuccess(id, true);
  };

  React.useEffect(() => {
    if (!existingAppId) return;

    void appsApi.getAppStatus(existingAppId).then(setApp);
  }, [existingAppId]);

  React.useEffect(() => {
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [timer]);

  const connectApp = async () => {
    try {
      setIsConnecting(true);
      let id: string;
      if (app?._id || existingAppId) {
        id = (app?._id || existingAppId)!;
        await appsApi.setAppStatus(id, {
          status: "pending",
          statusText:
            "app_google-business-profile_admin.form.pendingAuthorization" satisfies GoogleBusinessProfileAdminAllKeys,
        });
      } else {
        id = await appsApi.addNewApp(GoogleBusinessProfileApp.name);
      }

      const loginUrl = await appsApi.getAppLoginUrl(id);
      getStatus(id);
      window.open(loginUrl, "_blank", "popup=true");
    } catch (error: unknown) {
      onError(error instanceof Error ? error.message : String(error));
      setIsConnecting(false);
    }
  };

  const saveLocation = async (locationName: string) => {
    if (!appId) return;

    const location = locations.find(
      (item) => item.locationName === locationName,
    );

    if (!location) return;

    setIsBusy(true);
    try {
      await toastPromise(
        appsApi.callAdminApp(appId, "location", {
          method: "PUT",
          data: { location },
        }),
        {
          success: t("toast.changes_saved"),
          error: t("toast.request_error"),
        },
      );

      const status = await appsApi.getAppStatus(appId);
      setApp(status);
      const [listingDiff, settings] = await Promise.all([
        appsApi.callAdminApp<ListingDiffRow[]>(appId, "diff", {
          method: "GET",
        }),
        appsApi.callAdminApp<AppSettings>(appId, "settings", {
          method: "GET",
        }),
      ]);

      setDiff(listingDiff ?? []);
      setPrimaryCategory(settings?.primaryCategory?.name ?? "");
      setAdditionalCategories(settings?.additionalCategories ?? []);
      onSuccess(appId, true);
    } finally {
      setIsBusy(false);
    }
  };

  const saveCategories = async (
    primaryName: string,
    additional: GbpCategory[],
  ) => {
    if (!appId) return;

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
    if (!appId || selectedFields.length === 0) return;

    const needsConfirm = selectedFields.some((field) =>
      PRIMARY_FIELDS.includes(field),
    );

    if (path === "push" && needsConfirm && !confirmPrimary) {
      toast.error(t("form.confirmPrimary"));
      return;
    }

    setIsBusy(true);
    try {
      await toastPromise(
        appsApi.callAdminApp(appId, path, {
          method: "POST",
          data: { fields: selectedFields, confirmPrimary },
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
    } finally {
      setIsBusy(false);
    }
  };

  const saveSettings = async (next: {
    autoPushHours?: boolean;
    autoPushUrls?: boolean;
    autoPushDescription?: boolean;
  }) => {
    if (!appId) return;

    await appsApi.callAdminApp(appId, "settings", {
      method: "PUT",
      data: next,
    });
  };

  const suggestedCategories = suggestedCategoryQuery
    ? categories.filter((category) =>
        categoryLabel(category)
          .toLowerCase()
          .includes(suggestedCategoryQuery.toLowerCase()),
      )
    : [];

  return (
    <>
      <div className="flex items-center gap-4">
        <Button
          type="button"
          variant="default"
          onClick={connectApp}
          disabled={isConnecting}
          className="inline-flex gap-2 items-center w-full"
        >
          {isConnecting && <Spinner />}
          <span className="inline-flex gap-2 items-center">
            {t.rich(existingAppId ? "form.reconnect" : "form.connect", {
              app: () => (
                <ConnectedAppNameAndLogo
                  appName={GoogleBusinessProfileApp.name}
                />
              ),
            })}
          </span>
        </Button>
      </div>
      {app && (
        <ConnectedAppStatusMessage
          status={app.status}
          statusText={app.statusText}
        />
      )}
      {showConfig && appId && (
        <div className="flex flex-col gap-4 w-full mt-4 border-t pt-4">
          <div className="flex flex-col gap-2">
            <Label>{t("form.selectLocation.label")}</Label>
            <Combobox
              values={locations.map((location) => ({
                value: location.locationName,
                label: `${location.title}${location.address ? ` — ${location.address}` : ""}`,
              }))}
              disabled={isBusy || locations.length === 0}
              className="flex w-full font-normal text-base"
              searchLabel={t("form.selectLocation.searchLabel")}
              value={selectedLocation}
              onItemSelect={(value) => {
                setSelectedLocation(value);
                void saveLocation(value);
              }}
            />
          </div>
          {categories.length > 0 && (
            <div className="flex flex-col gap-2">
              <Label>{t("form.primaryCategory.label")}</Label>
              {suggestedCategoryQuery ? (
                <p className="text-xs text-muted-foreground">
                  {t("form.primaryCategory.hint", {
                    industry: suggestedCategoryQuery,
                  })}
                </p>
              ) : null}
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
                  const category = categories.find(
                    (item) => item.name === value,
                  );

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
                    <Button
                      key={category.name}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void saveCategories(
                          primaryCategory,
                          additionalCategories.filter(
                            (item) => item.name !== category.name,
                          ),
                        )
                      }
                    >
                      {categoryLabel(category)} ×
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}
          {diff.length > 0 && (
            <div className="flex flex-col gap-2">
              {diff.map((row) => (
                <label
                  key={row.field}
                  className="flex items-start gap-2 text-sm"
                >
                  <Checkbox
                    checked={selectedFields.includes(row.field)}
                    onCheckedChange={(checked) => {
                      setSelectedFields((current) =>
                        checked
                          ? [...current, row.field]
                          : current.filter((field) => field !== row.field),
                      );
                    }}
                  />
                  <span>
                    <strong>{fieldLabels[row.field]}</strong>
                    {": "}
                    {row.hacado || "—"} → {row.google || "—"}
                    {row.same ? " ✓" : ""}
                    {row.blocked
                      ? ` · ${t("form.weeklyScheduleRequired")}`
                      : ""}
                  </span>
                </label>
              ))}
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={confirmPrimary}
                  onCheckedChange={(checked) =>
                    setConfirmPrimary(checked === true)
                  }
                />
                {t("form.confirmPrimary")}
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => void runAction("import")}
                >
                  {t("form.import")}
                </Button>
                <Button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runAction("push")}
                >
                  {t("form.push")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => setSelectedFields([])}
                >
                  {t("form.keepBoth")}
                </Button>
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label className="flex items-center justify-between gap-2 text-sm">
              {t("form.autoPushHours")}
              <Switch
                checked={autoPushHours}
                onCheckedChange={(checked) => {
                  setAutoPushHours(checked);
                  void saveSettings({ autoPushHours: checked });
                }}
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-sm">
              {t("form.autoPushUrls")}
              <Switch
                checked={autoPushUrls}
                onCheckedChange={(checked) => {
                  setAutoPushUrls(checked);
                  void saveSettings({ autoPushUrls: checked });
                }}
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-sm">
              {t("form.autoPushDescription")}
              <Switch
                checked={autoPushDescription}
                onCheckedChange={(checked) => {
                  setAutoPushDescription(checked);
                  void saveSettings({ autoPushDescription: checked });
                }}
              />
            </label>
          </div>
        </div>
      )}
    </>
  );
};
