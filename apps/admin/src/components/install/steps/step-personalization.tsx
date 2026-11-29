"use client";

import { applyInstallPersonalization } from "@/components/install/actions";
import { useInstallWizard } from "@/components/install/install-wizard-context";
import { useI18n } from "@hacado/i18n/client";
import { AssetSelectorInput } from "@hacado/ui-admin/asset-selector-input";
import { ColorPickerInput } from "@hacado/ui-admin/color-picker-input";
import { FontLibraryCombobox } from "@hacado/ui-admin/font-library-combobox";
import { Button } from "@hacado/ui/button";
import { Label } from "@hacado/ui/label";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

const HEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;

export function StepPersonalization() {
  const t = useI18n("install");
  const router = useRouter();
  const { p, setP, setStep, refetch } = useInstallWizard();
  const [submitting, setSubmitting] = useState(false);

  const selectFontLabel = useMemo(
    () => t("wizard.personalization.selectFont"),
    [t],
  );

  const onContinue = async () => {
    if (!HEX.test(p.primaryColorHex) || !HEX.test(p.secondaryColorHex)) {
      toast.error(t("wizard.personalization.invalidColor"));
      return;
    }

    setSubmitting(true);
    try {
      const r = await applyInstallPersonalization({
        primaryColorHex: p.primaryColorHex,
        secondaryColorHex: p.secondaryColorHex,
        primaryFont: p.primaryFont,
        secondaryFont: p.secondaryFont,
        installLogo: p.installLogo,
      });

      if (!r.ok) {
        if (r.code === "invalid_logo") {
          toast.error(t("wizard.personalization.invalidLogo"));
        } else {
          toast.error(t("wizard.personalization.saveError"));
        }

        return;
      }

      await refetch();
      router.refresh();
      setStep(3);
      setP((prev) => ({ ...prev, step: 3 }));
      toast.success(t("wizard.personalization.saved"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">
          {t("wizard.personalization.title")}
        </h2>
        <p className="text-base text-muted-foreground">
          {t("wizard.personalization.subtitle")}
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>{t("wizard.personalization.primaryColor")}</Label>
          <ColorPickerInput
            value={p.primaryColorHex}
            onChange={(v) =>
              setP((prev) => ({
                ...prev,
                primaryColorHex: v && HEX.test(v) ? v : prev.primaryColorHex,
              }))
            }
          />
        </div>
        <div className="space-y-2">
          <Label>{t("wizard.personalization.secondaryColor")}</Label>
          <ColorPickerInput
            value={p.secondaryColorHex}
            onChange={(v) =>
              setP((prev) => ({
                ...prev,
                secondaryColorHex:
                  v && HEX.test(v) ? v : prev.secondaryColorHex,
              }))
            }
          />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>{t("wizard.personalization.primaryFont")}</Label>
          <FontLibraryCombobox
            detail="compact"
            prioritizeSelected
            className="w-full"
            searchLabel={selectFontLabel}
            value={p.primaryFont}
            onValueChange={(value) => {
              if (value) {
                setP((prev) => ({ ...prev, primaryFont: value }));
              }
            }}
          />
        </div>
        <div className="space-y-2">
          <Label>{t("wizard.personalization.secondaryFont")}</Label>
          <FontLibraryCombobox
            detail="compact"
            prioritizeSelected
            className="w-full"
            searchLabel={selectFontLabel}
            value={p.secondaryFont}
            onValueChange={(value) => {
              if (value) {
                setP((prev) => ({ ...prev, secondaryFont: value }));
              }
            }}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t("wizard.personalization.logo")}</Label>
        <AssetSelectorInput
          value={p.installLogo || ""}
          onChange={(v) => setP((prev) => ({ ...prev, installLogo: v ?? "" }))}
          accept="image/*"
          placeholder={t("wizard.personalization.logoPlaceholder")}
        />
        {p.installLogo?.trim() ? (
          <div className="flex justify-center rounded-lg border bg-muted/30 p-4 relative">
            <img
              src={p.installLogo}
              alt={t("wizard.personalization.logoPreviewAlt")}
              className="max-h-36 max-w-full object-contain"
            />
            <Button
              variant="ghost-destructive"
              type="button"
              className="absolute top-2 right-2"
              onClick={() => setP((prev) => ({ ...prev, installLogo: null }))}
              title={t("wizard.personalization.removeLogo")}
            >
              <X className="size-4" />
            </Button>
          </div>
        ) : null}
      </div>

      <p className="text-sm text-muted-foreground">
        {t("wizard.personalization.editLater")}
      </p>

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
          onClick={() => void onContinue()}
          disabled={submitting}
        >
          {submitting ? <Spinner /> : null}
          {t("wizard.common.continue")}
        </Button>
      </div>
    </div>
  );
}
