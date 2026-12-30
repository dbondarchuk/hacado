"use client";

import { DiscountForm } from "@/components/admin/catalog/discounts/form";
import {
  avoInsights,
  type InsightDetailResponse,
} from "@hacado/api-sdk/admin/avo-insights";
import { discountsApi } from "@hacado/api-sdk/admin/discounts";
import { useI18n, useLocale } from "@hacado/i18n/client";
import type {
  InsightAsset,
  InsightMaterialReference,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import type { DiscountUpdateModel } from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
import { Button } from "@hacado/ui/button";
import { ComboboxAsync } from "@hacado/ui/combobox-async";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { CopyButton } from "@hacado/ui/copy-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@hacado/ui/dialog";
import { toast } from "@hacado/ui/sonner";
import { hasPermission } from "@hacado/utils/permissions";
import { useEffect, useState } from "react";

type Detail = InsightDetailResponse;
export type PendingMaterialPreparation = {
  assets: InsightAsset[];
  brief: string;
  rememberSelection: boolean;
  regenerate: boolean;
};

export type InsightMaterialAdapter = {
  asset: InsightAsset;
  provider: string;
  resourceId?: string;
  canCreate: boolean;
  busy: boolean;
  awaitingCreation: boolean;
  clear: () => void;
  restore: (references: InsightMaterialReference[]) => void;
  startDraft: (
    detail: Detail,
    brief: string,
    pending: PendingMaterialPreparation,
  ) => Promise<void>;
  controls: (
    detail: Detail,
    selected: InsightAsset[],
    emailTemplateId: string | undefined,
    disabled: boolean,
  ) => React.ReactNode;
  dialog: React.ReactNode;
};

async function fetchDiscounts(page: number, search?: string) {
  const limit = 25;
  const result = await discountsApi.getDiscounts({
    page,
    limit,
    search,
    enabled: [true],
  });

  return {
    items: result.items.map((item) => ({ value: item._id, label: item.name })),
    hasMore: page * limit < result.total,
  };
}

function useDiscountMaterial(
  onCreated: (
    pending: PendingMaterialPreparation,
    reference: InsightMaterialReference,
  ) => void,
): InsightMaterialAdapter {
  const t = useI18n("admin");
  const label = (key: string) => t(`avoInsights.${key}` as never) as string;
  const locale = useLocale();
  const timeZone = useTimeZone();
  const formatCurrency = useCurrencyFormat();
  const { user } = useAuth();
  const [id, setId] = useState<string>();
  const [selectedItem, setSelectedItem] = useState<{
    value: string;
    label: string;
  }>();

  const [codes, setCodes] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DiscountUpdateModel>();
  const [pending, setPending] = useState<PendingMaterialPreparation>();
  const [creating, setCreating] = useState(false);
  const canCreate = hasPermission(user, "discount", "create");

  const formatDate = (date: Date) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone }).format(
      new Date(date),
    );

  const createDraft = async () => {
    if (!draft || !pending || creating || !canCreate) return;

    setCreating(true);
    try {
      const created = await discountsApi.createDiscount(draft);
      setId(created._id);
      setSelectedItem({ value: created._id, label: draft.name });
      setDraft(undefined);
      setPending(undefined);
      onCreated(pending, {
        provider: "core:discount",
        asset: "discount",
        resourceId: created._id,
      });
    } catch {
      toast.error(label("discountCreateFailed"));
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    setCodes([]);
    if (!id) return;

    let active = true;
    void discountsApi
      .getDiscounts({ priorityId: [id], limit: 25 })
      .then((result) => {
        const item = result.items.find((discount) => discount._id === id);
        if (active && item) {
          setSelectedItem({ value: item._id, label: item.name });
          setCodes(item.codes);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [id]);

  return {
    asset: "discount",
    provider: "core:discount",
    resourceId: id,
    canCreate,
    busy: creating,
    awaitingCreation: !!draft && !id,
    clear: () => {
      setId(undefined);
      setSelectedItem(undefined);
      setDraft(undefined);
      setPending(undefined);
    },
    restore: (references) => {
      setId(
        references.find(
          (ref) => ref.provider === "core:discount" && ref.asset === "discount",
        )?.resourceId,
      );

      setSelectedItem(undefined);
      setDraft(undefined);
      setPending(undefined);
    },
    async startDraft(detail, brief, request) {
      if (!canCreate) throw new Error(label("selectDiscount"));

      const proposal = await avoInsights.draftDiscount(
        detail.insight._id,
        detail.insight.revision,
        brief,
      );

      setDraft({
        ...proposal,
        ...(proposal.endDate ? { endDate: new Date(proposal.endDate) } : {}),
        ...(proposal.startDate
          ? { startDate: new Date(proposal.startDate) }
          : {}),
      });

      setPending(request);
    },
    controls: (detail, selected, emailTemplateId, disabled) => (
      <div className="space-y-2">
        <ComboboxAsync
          fetchItems={fetchDiscounts}
          value={id}
          selectedItem={selectedItem}
          onChange={(value) => {
            setId(value);
            if (value) {
              setDraft(undefined);
              setPending(undefined);
            }
          }}
          allowClear
          placeholder={label("selectDiscount")}
          disabled={disabled || creating}
          className="w-full min-w-0"
        />
        {draft && !id && (
          <div className="space-y-3 rounded-md border bg-muted/30 p-3">
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {label("discountDraftTitle")}
              </p>
              <p className="text-xs text-muted-foreground">
                {label("discountDraftNotCreated")}
              </p>
              {!draft.enabled && (
                <p className="text-xs text-muted-foreground">
                  {label("discountDraftDisabled")}
                </p>
              )}
              {(!!draft.limitTo?.length ||
                !!draft.appointmentStartDate ||
                !!draft.appointmentEndDate) && (
                <p className="text-xs text-muted-foreground">
                  {label("discountDraftRestrictions")}
                </p>
              )}
              <p className="text-sm font-medium">{draft.name}</p>
              <p className="text-sm">
                {draft.type === "percentage"
                  ? `${draft.value}%`
                  : formatCurrency(draft.value)}
                {" · "}
                {draft.codes.join(", ")}
              </p>
              {draft.startDate && (
                <p className="text-xs text-muted-foreground">
                  {label("discountStarts")}: {formatDate(draft.startDate)}
                </p>
              )}
              {draft.endDate && (
                <p className="text-xs text-muted-foreground">
                  {label("discountExpires")}: {formatDate(draft.endDate)}
                </p>
              )}
              {draft.maxUsage && (
                <p className="text-xs text-muted-foreground">
                  {label("discountMaxUsage")}: {draft.maxUsage}
                </p>
              )}
              {draft.maxUsagePerCustomer && (
                <p className="text-xs text-muted-foreground">
                  {label("discountMaxPerCustomer")}: {draft.maxUsagePerCustomer}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled || creating}
                onClick={() => setOpen(true)}
              >
                {label("editDiscountDraft")}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={disabled || creating}
                onClick={() => void createDraft()}
              >
                {label(creating ? "creatingDiscount" : "createDiscount")}
              </Button>
            </div>
          </div>
        )}
        {selected.includes("email") && (
          <p className="text-xs text-muted-foreground">
            {label("discountEmailHint")}
          </p>
        )}
        {selected.includes("email") && emailTemplateId && (
          <p className="text-xs text-muted-foreground">
            {label("discountTemplateHint")}
          </p>
        )}
        {codes.map((code) => (
          <div key={code} className="flex items-center gap-2">
            <span className="font-mono text-sm">{code}</span>
            <CopyButton value={code} />
          </div>
        ))}
        {selected.includes("email") &&
          detail.insight.detectorId === "retention" &&
          detail.emailAction === "customer-message" && (
            <p className="text-xs text-muted-foreground">
              {label("returnDiscountHint")}
            </p>
          )}
        {!id && !draft && canCreate && (
          <p className="text-xs text-muted-foreground">
            {label("discountDraftHint")}
          </p>
        )}
      </div>
    ),
    dialog: (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{label("editDiscountDraft")}</DialogTitle>
            <DialogDescription>
              {label("discountDraftNotCreated")}
            </DialogDescription>
          </DialogHeader>
          <DiscountForm
            initialData={draft}
            onDraftSave={(updated) => {
              setDraft(updated);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    ),
  };
}

/** Register material-specific interfaces here; the insight dialog handles the common lifecycle. */
export function useInsightMaterialProviders(
  onCreated: (
    pending: PendingMaterialPreparation,
    reference: InsightMaterialReference,
  ) => void,
) {
  const discount = useDiscountMaterial(onCreated);
  return [discount];
}

function DiscountMaterialSummary({
  preparation,
}: {
  preparation: InsightPreparation;
}) {
  const codes = preparation.result?.data?.codes;
  return (
    <div className="space-y-2 text-sm">
      {preparation.result?.summary && <p>{preparation.result.summary}</p>}
      {Array.isArray(codes) &&
        codes
          .filter((code): code is string => typeof code === "string")
          .map((code) => (
            <div key={code} className="flex items-center gap-2">
              <span className="font-mono">{code}</span>
              <CopyButton value={code} />
            </div>
          ))}
    </div>
  );
}

const summaries: Partial<
  Record<InsightAsset, React.ComponentType<{ preparation: InsightPreparation }>>
> = { discount: DiscountMaterialSummary };

export function InsightMaterialResourceSummary({
  preparation,
}: {
  preparation: InsightPreparation;
}) {
  const Summary = summaries[preparation.asset];
  return Summary ? <Summary preparation={preparation} /> : null;
}
