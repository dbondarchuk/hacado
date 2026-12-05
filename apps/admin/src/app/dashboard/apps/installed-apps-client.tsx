"use client";

import { ConnectedAppRow } from "@/components/admin/apps/connected-app";
import { AvailableApps } from "@hacado/app-store";
import { withCatalogTarget } from "@hacado/app-store/utils";
import { useI18n } from "@hacado/i18n/client";
import { ConnectedApp } from "@hacado/types/apps";
import { DataTableToolbar } from "@hacado/ui-admin/data-table";
import { EmptyState } from "@hacado/ui-admin/empty-state";
import { MemberSelector } from "@hacado/ui-admin/member-selector";
import { Input } from "@hacado/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@hacado/ui/tabs";
import React from "react";

type InstalledAppsClientProps = {
  apps: ConnectedApp[];
  currentMemberId: string;
  showCompanyScope: boolean;
  showMemberPicker: boolean;
  /** Member IDs omitted from the picker (e.g. owners when viewer is not owner). */
  excludeMemberIds?: string[];
};

type AppsScope = "company" | "member";

export const InstalledAppsClient: React.FC<InstalledAppsClientProps> = ({
  apps,
  currentMemberId,
  showCompanyScope,
  showMemberPicker,
  excludeMemberIds,
}) => {
  const tApps = useI18n("apps");
  const [search, setSearch] = React.useState("");
  const [scope, setScope] = React.useState<AppsScope>(
    showCompanyScope ? "company" : "member",
  );

  const [memberId, setMemberId] = React.useState(currentMemberId);

  const normalizedSearch = search.trim().toLowerCase();

  const scopedApps = React.useMemo(() => {
    return apps.filter((app) => {
      const { target } = withCatalogTarget(app);
      if (scope === "company") return target === "company";

      return target === "member" && app.memberId === memberId;
    });
  }, [apps, scope, memberId]);

  const filteredApps = React.useMemo(() => {
    if (!normalizedSearch) return scopedApps;

    return scopedApps.filter((app) => {
      const descriptor = AvailableApps[app.name];
      const translatedName = descriptor
        ? tApps(descriptor.displayName as any).toLowerCase()
        : "";

      const internalName = app.name.toLowerCase();

      return (
        internalName.includes(normalizedSearch) ||
        translatedName.includes(normalizedSearch)
      );
    });
  }, [scopedApps, normalizedSearch, tApps]);

  return (
    <div className="flex min-w-0 w-full flex-col gap-4">
      <DataTableToolbar className="flex-wrap [&>div]:flex-wrap">
        {showCompanyScope ? (
          <Tabs
            value={scope}
            onValueChange={(value) => setScope(value as AppsScope)}
            className="shrink-0"
          >
            <TabsList>
              <TabsTrigger value="company">
                {tApps("target.company")}
              </TabsTrigger>
              <TabsTrigger value="member">{tApps("target.member")}</TabsTrigger>
            </TabsList>
          </Tabs>
        ) : null}
        {scope === "member" && showMemberPicker ? (
          <MemberSelector
            className="order-3 h-8 w-full min-w-0 basis-full sm:order-2 sm:w-56 sm:basis-auto"
            size="sm"
            value={memberId}
            excludeIds={excludeMemberIds}
            onItemSelect={setMemberId}
          />
        ) : null}
        <div className="order-2 min-w-0 flex-1 sm:order-3">
          <Input
            h="sm"
            name="installed-apps-search"
            type="search"
            role="searchbox"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            data-1p-ignore
            data-lpignore="true"
            data-form-type="other"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setSearch("");
              }
            }}
            placeholder={tApps("installedApps.searchPlaceholder")}
            className="w-full min-w-0"
          />
        </div>
      </DataTableToolbar>

      {scopedApps.length === 0 ? (
        <EmptyState title={tApps("installedApps.noInstalledApps")} />
      ) : filteredApps.length === 0 ? (
        <EmptyState title={tApps("installedApps.noResults")} />
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-2">
          {filteredApps.map((app) => (
            <ConnectedAppRow app={app} key={app._id} />
          ))}
        </div>
      )}
    </div>
  );
};
