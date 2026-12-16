"use client";

import { avoInsights } from "@hacado/api-sdk/admin/avo-insights";
import { useI18n } from "@hacado/i18n/client";
import type { InsightSettings } from "@hacado/types/avo-insights";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import { Card, CardContent, CardHeader, CardTitle } from "@hacado/ui/card";
import {
  Form,
  FormControl,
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
import { toastPromise } from "@hacado/ui/sonner";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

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

export function AvoInsightsSettingsForm({
  initial,
  regional,
}: {
  initial: InsightSettings;
  regional: Array<{ id: string; name: string }>;
}) {
  const t = useI18n("admin");
  const tUi = useI18n("ui");
  const label = (key: string) => t(("avoInsights." + key) as never) as string;
  const form = useForm<InsightSettings>({
    defaultValues: initial,
    mode: "all",
  });

  const busy = form.formState.isSubmitting;
  const router = useRouter();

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
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name="enabled"
          render={({ field }) => (
            <SwitchCardFormItem
              label={label("enabled")}
              description={label("settingsDescription")}
              checked={field.value}
              disabled={busy}
              onCheckedChange={field.onChange}
            />
          )}
        />
        <Card>
          <CardHeader>
            <CardTitle variant="section">{label("seasonalSettings")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormField
              control={form.control}
              name="leadDays"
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
                          disabled={busy}
                          className={InputGroupInputClasses()}
                          onChange={(event) =>
                            field.onChange(event.target.valueAsNumber)
                          }
                        />
                      </InputGroupInput>
                      <InputGroupAddon className={InputGroupAddonClasses()}>
                        {tUi("durationInput.days")}
                      </InputGroupAddon>
                    </InputGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <fieldset className="space-y-3">
              <legend className="mb-3 text-sm font-medium">
                {label("occasionsTitle")}
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                {occasions.map((id) => (
                  <FormField
                    key={id}
                    control={form.control}
                    name="disabledOccasions"
                    render={({ field }) => (
                      <SwitchCardFormItem
                        label={label("occasions." + id)}
                        checked={!field.value.includes(id)}
                        disabled={busy}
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
                <div className="grid gap-4 sm:grid-cols-2">
                  {regional.map((option) => (
                    <FormField
                      key={option.id}
                      control={form.control}
                      name="regionalOccasions"
                      render={({ field }) => (
                        <SwitchCardFormItem
                          label={option.name}
                          checked={field.value.includes(option.id)}
                          disabled={busy}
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
          </CardContent>
        </Card>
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
