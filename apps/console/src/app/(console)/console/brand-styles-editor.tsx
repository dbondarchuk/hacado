"use client";

import { useI18n } from "@hacado/i18n/client";
import {
  colors,
  colorsLabels,
  type ColorOverrideSchema,
} from "@hacado/types/configuration/styling";
import { ColorPickerInput } from "@hacado/ui-admin/color-picker-input";
import { FontLibraryCombobox } from "@hacado/ui-admin/font-library-combobox";
import { Button } from "@hacado/ui/button";
import { Combobox } from "@hacado/ui/combobox";
import { Label } from "@hacado/ui/label";
import { Plus, Trash2 } from "lucide-react";

type ColorType = ColorOverrideSchema["type"];
export type ColorDraft = { id: number; type?: ColorType; value: string };
type FontRoles = { primary?: string; secondary?: string; tertiary?: string };

export function BrandStylesEditor({
  colorRows,
  onColorsChange,
  fonts,
  onFontsChange,
  nextColorId,
}: {
  colorRows: ColorDraft[];
  onColorsChange: (rows: ColorDraft[]) => void;
  fonts: FontRoles;
  onFontsChange: (fonts: FontRoles) => void;
  nextColorId: () => number;
}) {
  const t = useI18n("admin");
  const updateRow = (index: number, update: Partial<ColorDraft>) =>
    onColorsChange(
      colorRows.map((row, i) => (i === index ? { ...row, ...update } : row)),
    );

  return (
    <section className="rounded-xl border bg-card p-5 md:p-6">
      <h2 className="font-semibold">Brand styles</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Choose fonts and override the colors used across the demo.
      </p>
      <div className="mt-6">
        <h3 className="text-sm font-medium">Fonts</h3>
        <div className="mt-3 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3">
          {(["primary", "secondary", "tertiary"] as const).map((role) => (
            <div key={role} className="min-w-0 space-y-2">
              <Label id={`brand-font-${role}`}>
                {role === "primary"
                  ? "Primary font"
                  : role === "secondary"
                    ? "Secondary font"
                    : "Tertiary font"}
              </Label>
              <div role="group" aria-labelledby={`brand-font-${role}`}>
                <FontLibraryCombobox
                  detail="compact"
                  allowClear
                  value={fonts[role]}
                  onValueChange={(value) =>
                    onFontsChange({ ...fonts, [role]: value })
                  }
                  className="w-full"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium">Color overrides</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Set only the colors you want to change.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={colorRows.length >= colors.length}
            onClick={() =>
              onColorsChange([...colorRows, { id: nextColorId(), value: "" }])
            }
          >
            <Plus className="size-4" /> Add color
          </Button>
        </div>
        {colorRows.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No color overrides added.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {colorRows.map((row, index) => (
              <div
                key={row.id}
                className="min-w-0 rounded-lg border bg-muted/30 p-4"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-sm font-medium">
                    {row.type ? colorsLabels[row.type] : "New color"}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${row.type ? colorsLabels[row.type] : "color"}`}
                    onClick={() =>
                      onColorsChange(colorRows.filter((_, i) => i !== index))
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor={`color-type-${row.id}`}>Type</Label>
                    <Combobox
                      id={`color-type-${row.id}`}
                      aria-label="Color type"
                      value={row.type}
                      onItemSelect={(value) =>
                        updateRow(index, { type: value as ColorType })
                      }
                      values={colors
                        .filter(
                          (type) =>
                            type === row.type ||
                            !colorRows.some((item) => item.type === type),
                        )
                        .map((type) => ({
                          value: type,
                          label: t(`appearance.styling.colors.${type}`),
                        }))}
                      searchLabel="Select color type"
                    />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor={`color-value-${row.id}`}>Color</Label>
                    <ColorPickerInput
                      id={`color-value-${row.id}`}
                      value={row.value}
                      required
                      pattern="#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?"
                      placeholder="#ffffff"
                      onChange={(value) =>
                        updateRow(index, { value: value ?? "" })
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
