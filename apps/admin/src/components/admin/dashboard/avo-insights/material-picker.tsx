"use client";
import { avoInsights } from "@hacado/api-sdk/admin/avo-insights";
import { templatesApi } from "@hacado/api-sdk/admin/templates";
import { useI18n } from "@hacado/i18n/client";
import type { InsightAsset } from "@hacado/types/avo-insights";
import { SwitchCard } from "@hacado/ui-admin/switch-card";
import { Button } from "@hacado/ui/button";
import { ComboboxAsync } from "@hacado/ui/combobox-async";
import { Textarea } from "@hacado/ui/textarea";
import { LoaderCircle, Sparkles } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { InsightMaterialAdapter } from "./material-providers";

type Detail = Awaited<ReturnType<typeof avoInsights.get>>;

async function fetchEmailTemplates(page: number, search?: string) {
  const limit = 25;
  const result = await templatesApi.getTemplates({
    type: ["email"],
    page,
    limit,
    search,
  });

  return {
    items: result.items.map((item) => ({ value: item._id, label: item.name })),
    hasMore: page * limit < result.total,
  };
}

export function MaterialPicker({
  detail,
  materialProviders,
  selected,
  setSelected,
  emailTemplateId,
  setEmailTemplateId,
  busy,
  preparing,
  brief,
  setBrief,
  hasPreparedMaterial,
  prepareMaterials,
  label,
}: {
  detail: Detail;
  materialProviders: InsightMaterialAdapter[];
  selected: InsightAsset[];
  setSelected: Dispatch<SetStateAction<InsightAsset[]>>;
  emailTemplateId: string | undefined;
  setEmailTemplateId: Dispatch<SetStateAction<string | undefined>>;
  busy: boolean;
  preparing: boolean;
  brief: string;
  setBrief: Dispatch<SetStateAction<string>>;
  hasPreparedMaterial: (asset: InsightAsset) => boolean;
  prepareMaterials: (assets: InsightAsset[], brief: string) => void;
  label: (key: string) => string;
}) {
  const t = useI18n("admin");
  const tAll = useI18n();
  return (
    <div className="space-y-3 rounded-xl border p-4">
      <h3 className="font-medium">{label("materials")}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {[...detail.assets]
          .sort(
            (a, b) =>
              Number(
                materialProviders.some((provider) => provider.asset === b),
              ) -
                Number(
                  materialProviders.some((provider) => provider.asset === a),
                ) || Number(b === "email") - Number(a === "email"),
          )
          .map((asset) => {
            const provider = materialProviders.find(
              (item) => item.asset === asset,
            );

            return (
              <SwitchCard
                key={asset}
                label={tAll(
                  detail.materials.find((material) => material.asset === asset)
                    ?.label ?? asset,
                )}
                checked={
                  selected.includes(asset) ||
                  (!provider && hasPreparedMaterial(asset))
                }
                disabled={
                  busy ||
                  preparing ||
                  materialProviders.some((item) => item.busy) ||
                  (!provider && hasPreparedMaterial(asset))
                }
                onCheckedChange={(checked) => {
                  if (asset === "email" && !checked) {
                    setEmailTemplateId(undefined);
                  }

                  if (!checked) provider?.clear();
                  setSelected((prev) =>
                    checked
                      ? [...new Set([...prev, asset])]
                      : prev.filter((item) => item !== asset),
                  );
                }}
              >
                {provider &&
                  selected.includes(asset) &&
                  provider.controls(
                    detail,
                    selected,
                    emailTemplateId,
                    busy || preparing,
                  )}
                {asset === "email" &&
                  (selected.includes(asset) || hasPreparedMaterial(asset)) && (
                    <div className="space-y-2">
                      {detail.emailAction === "template" && (
                        <p className="text-xs text-muted-foreground">
                          {label("emailTemplateHint")}
                        </p>
                      )}
                      <p className="text-sm font-medium">
                        {label("useExistingEmailTemplate")}
                      </p>
                      <ComboboxAsync
                        fetchItems={fetchEmailTemplates}
                        value={emailTemplateId}
                        onChange={setEmailTemplateId}
                        allowClear
                        placeholder={t("communications.selectTemplate")}
                        disabled={busy || preparing}
                        className="w-full min-w-0"
                      />
                    </div>
                  )}
              </SwitchCard>
            );
          })}
      </div>
      <label className="block text-sm" htmlFor="avo-campaign-brief">
        {label("brief")}
      </label>
      <Textarea
        id="avo-campaign-brief"
        disabled={busy || preparing}
        value={brief}
        maxLength={2000}
        onChange={(e) => setBrief(e.target.value)}
        placeholder={label("briefHint")}
      />
      <p className="text-xs text-muted-foreground">
        {label("draftNote")} {label("preserveMaterials")}
      </p>
      <Button
        size="sm"
        disabled={
          busy ||
          preparing ||
          materialProviders.some((provider) => provider.busy) ||
          materialProviders.some(
            (provider) =>
              selected.includes(provider.asset) && provider.awaitingCreation,
          ) ||
          materialProviders.some(
            (provider) =>
              selected.includes(provider.asset) &&
              !provider.resourceId &&
              !provider.canCreate,
          ) ||
          (!materialProviders.some(
            (provider) =>
              selected.includes(provider.asset) &&
              (!provider.resourceId ||
                provider.resourceId !==
                  detail.materialSelection?.materialReferences?.find(
                    (ref) =>
                      ref.provider === provider.provider &&
                      ref.asset === provider.asset,
                  )?.resourceId),
          ) &&
            !emailTemplateId &&
            !selected.some((asset) => !hasPreparedMaterial(asset)))
        }
        onClick={() =>
          void prepareMaterials(
            emailTemplateId
              ? [...new Set<InsightAsset>([...selected, "email"])]
              : selected,
            brief,
          )
        }
      >
        {busy || preparing ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : (
          <Sparkles className="size-4" />
        )}
        {label(busy || preparing ? "preparing" : "prepareSelected")}
      </Button>
    </div>
  );
}
