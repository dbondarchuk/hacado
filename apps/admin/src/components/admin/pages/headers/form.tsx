"use client";

import { useAvoFormSurface } from "@/components/admin/avo";
import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { pageHeadersApi } from "@hacado/api-sdk/admin/page-headers";
import { useI18n } from "@hacado/i18n/client";
import { I18nRichText } from "@hacado/i18n/components";
import type { AdminKeys } from "@hacado/i18n/keys";
import {
  resolveHeaderStyle,
  resolveHeaderWidth,
} from "@hacado/page-builder-base/header";
import { Header } from "@hacado/page-builder-base/reader";
import { ColorExtendedInput } from "@hacado/page-builder-base/style-inputs";
import { bodyTextToString, EditableText } from "@hacado/rte";
import {
  ButtonSizes,
  ButtonVariants,
  LinkMenuItem,
} from "@hacado/types/configuration/styling";
import {
  getPageHeaderSchemaWithUniqueNameCheck,
  pageHeaderBorderRadius,
  pageHeaderCollapsedMenuBehavior,
  pageHeaderLogoNameFontSize,
  pageHeaderLogoNameFontWeight,
  pageHeaderLogoSize,
  pageHeaderPositionType,
  PageHeaderUpdateModel,
  resolvePageHeaderPosition,
} from "@hacado/types/pages";
import { AssetSelectorInput } from "@hacado/ui-admin/asset-selector-input";
import { NameIdentityBar } from "@hacado/ui-admin/name-identity-bar";
import { PageHeader } from "@hacado/ui-admin/page-header";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { Sortable } from "@hacado/ui-admin/sortable";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import { BooleanSelect } from "@hacado/ui/boolean-select";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Combobox } from "@hacado/ui/combobox";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@hacado/ui/form";
import { useDebounceCacheFn } from "@hacado/ui/hooks";
import { Input } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupAddonClasses,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import {
  RadioButtonGroup,
  RadioButtonGroupItem,
} from "@hacado/ui/radio-button-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toastPromise } from "@hacado/ui/sonner";
import {
  ResponsiveTabsList,
  Tabs,
  TabsContent,
  TabsTrigger,
} from "@hacado/ui/tabs";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useMemo, useState } from "react";
import {
  useFieldArray,
  useForm,
  useWatch,
  type FieldPath,
} from "react-hook-form";
import { MenuItemCard } from "../../menu-item/menu-item-card";
import { useCollapsedSortableItems } from "../../menu-item/use-collapsed-sortable-items";
import { applyPageHeaderFormProposal } from "./form-proposal";

type PageFormValues = PageHeaderUpdateModel;

const RestScrollRow: React.FC<{
  label?: React.ReactNode;
  description?: React.ReactNode;
  rest: React.ReactNode;
  scrolled: React.ReactNode;
  mobile?: React.ReactNode;
  mobileScrolled?: React.ReactNode;
  showScrolled: boolean;
  restLabel: string;
  scrolledLabel: string;
  mobileLabel?: string;
  mobileScrolledLabel?: string;
  className?: string;
}> = ({
  label,
  description,
  rest,
  scrolled,
  mobile,
  mobileScrolled,
  showScrolled,
  restLabel,
  scrolledLabel,
  mobileLabel,
  mobileScrolledLabel,
  className,
}) => (
  <div className={cn("flex flex-col gap-2 border rounded-lg p-4", className)}>
    {label && <div className="text-sm font-medium">{label}</div>}
    {description ? (
      <p className="text-sm text-muted-foreground">{description}</p>
    ) : null}
    <div
      className={cn(
        "grid gap-3",
        showScrolled ? "md:grid-cols-2" : "grid-cols-1",
      )}
    >
      <div className="flex flex-col gap-1">
        {(showScrolled || mobile) && (
          <span className="text-xs text-muted-foreground">{restLabel}</span>
        )}
        {rest}
      </div>
      {showScrolled && (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">{scrolledLabel}</span>
          {scrolled}
        </div>
      )}
      {mobile && (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">{mobileLabel}</span>
          {mobile}
        </div>
      )}
      {showScrolled && mobileScrolled && (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">
            {mobileScrolledLabel}
          </span>
          {mobileScrolled}
        </div>
      )}
    </div>
  </div>
);

export const PageHeaderForm: React.FC<{
  initialData?: PageHeaderUpdateModel & { _id?: string };
  brandName: string;
  brandLogo?: string;
}> = ({ initialData, brandName, brandLogo }) => {
  const t = useI18n("admin");

  const positionDescriptionKey = (
    value: (typeof pageHeaderPositionType)[number],
  ) => `pages.headers.form.position.descriptions.${value}` as AdminKeys;

  const positionValues = pageHeaderPositionType.map((value) => ({
    value,
    shortLabel: t(`pages.headers.form.position.values.${value}`),
    label: (
      <div className="flex flex-col gap-0.5 py-0.5 text-sm whitespace-normal">
        <I18nRichText
          namespace="admin"
          text={positionDescriptionKey(value)}
          args={{
            b: (chunks: React.ReactNode) => (
              <span className="font-medium text-foreground">{chunks}</span>
            ),
          }}
        />
      </div>
    ),
  }));

  const cachedUniqueSlugCheck = useDebounceCacheFn(
    pageHeadersApi.checkUniquePageHeaderName,
    300,
  );

  const formSchema = getPageHeaderSchemaWithUniqueNameCheck(
    (slug) => cachedUniqueSlugCheck(slug, initialData?._id),
    "pages.headers.name.unique",
  );

  const [loading, setLoading] = useState(false);
  const [previewScrolled, setPreviewScrolled] = useState(false);
  const [previewMobile, setPreviewMobile] = useState(false);
  const [logoTextEditorKeys, setLogoTextEditorKeys] = useState<
    Record<string, number>
  >({});

  const router = useRouter();

  const defaultPosition = resolvePageHeaderPosition({
    position: initialData?.position,
    sticky: initialData?.sticky,
  });

  const form = useForm<PageFormValues>({
    resolver: zodResolver(formSchema),
    mode: "all",
    reValidateMode: "onChange",
    defaultValues: {
      menu: [],
      showLogo: false,
      hideName: false,
      ...initialData,
      position: initialData?.position ?? defaultPosition,
      sticky:
        (initialData?.position ?? defaultPosition) === "sticky" ||
        Boolean(initialData?.sticky),
    },
  });

  const headerId = initialData?._id;

  useAvoFormSurface(
    {
      surface: "page-header",
      entityType: "page-header",
      entityId: headerId ?? null,
      mode: headerId ? "edit" : "create",
      getSummary: () => {
        // Read at call time via ref in useAvoFormSurface - do not watch() into deps
        // (new object identity each render causes an update loop).
        const values = form.getValues();

        return {
          headerId: headerId || undefined,
          title: values.name || undefined,
          ...values,
          menu: Array.isArray(values.menu) ? values.menu : [],
          menuItemCount: Array.isArray(values.menu) ? values.menu.length : 0,
        };
      },
      fillForm: (proposal: AvoProposal) => {
        if (proposal.kind !== "generic") return;

        const payload = proposal.payload;
        if (!payload || typeof payload !== "object") return;

        const record = payload as Record<string, unknown>;
        const action =
          typeof record.action === "string" ? record.action : undefined;

        if (action && action !== "pageHeaderChange") return;

        const data =
          record.data &&
          typeof record.data === "object" &&
          !Array.isArray(record.data)
            ? (record.data as Record<string, unknown>)
            : record;

        applyPageHeaderFormProposal(
          {
            getValue: (name) =>
              form.getValues(name as FieldPath<PageFormValues>),
            setValue: (name, value) =>
              form.setValue(name as FieldPath<PageFormValues>, value as never, {
                shouldDirty: true,
                shouldValidate: true,
              }),
          },
          data,
          record.resetFields,
        );
      },
    },
    [headerId],
  );

  const breadcrumbItems = useMemo(
    () => [
      { title: t("assets.dashboard"), link: "/dashboard" },
      { title: t("pages.title"), link: "/dashboard/pages" },
      { title: t("pages.headers.title"), link: "/dashboard/pages/headers" },
      {
        title: initialData?._id
          ? t("pages.headers.edit")
          : t("pages.headers.new"),
        link: initialData?._id
          ? `/dashboard/pages/headers/${initialData._id}`
          : "/dashboard/pages/headers/new",
      },
    ],
    [initialData?._id, t],
  );

  const onSubmit = async (data: PageFormValues) => {
    try {
      setLoading(true);

      const position = resolvePageHeaderPosition(data);
      const payload: PageHeaderUpdateModel = {
        ...data,
        position,
        sticky: position === "sticky",
      };

      const fn = async () => {
        if (!initialData?._id) {
          const { _id } = await pageHeadersApi.createPageHeader(payload);
          router.push(`/dashboard/pages/headers/${_id}`);
        } else {
          await pageHeadersApi.updatePageHeader(initialData._id, payload);
          router.refresh();
        }
      };

      await toastPromise(fn(), {
        success: t("pages.headers.toasts.changesSaved"),
        error: t("common.toasts.error"),
      });
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const { fields, append, remove, swap, update } = useFieldArray({
    control: form.control,
    name: "menu",
  });

  const ids = useMemo(() => fields.map((x) => x.id), [fields]);

  const {
    allCollapsed: allMenuItemsCollapsed,
    toggleAll: toggleAllMenuItems,
    toggleOne: toggleMenuItem,
    isCollapsed: isMenuItemCollapsed,
  } = useCollapsedSortableItems(ids);

  const sort = (activeId: string, overId: string) => {
    const activeIndex = fields.findIndex((x) => x.id === activeId);
    const overIndex = fields.findIndex((x) => x.id === overId);

    if (activeIndex < 0 || overIndex < 0) return;

    swap(activeIndex, overIndex);
  };

  const addNew = () => {
    append({
      type: "link",
    } as Partial<LinkMenuItem> as LinkMenuItem);
  };

  const watchedConfig = useWatch({ control: form.control }) as PageFormValues;
  const position = resolvePageHeaderPosition({
    position: watchedConfig?.position,
    sticky: watchedConfig?.sticky,
  });

  const showScrolled = position === "sticky" || position === "fixed";

  type StyleName = FieldPath<PageFormValues>;

  const colorField = <TName extends StyleName>(
    name: TName,
    allowTransparent = true,
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <ColorExtendedInput
              defaultValue={
                name.startsWith("menuButton.") &&
                (name.includes(".scrolled.") || name.includes(".mobile."))
                  ? (field.value as string | null | undefined)
                  : ((field.value as string | null) ?? null)
              }
              inheritLabel={
                name.startsWith("menuButton.") &&
                (name.includes(".scrolled.") || name.includes(".mobile."))
                  ? t("pages.headers.form.inherit")
                  : undefined
              }
              nullable
              allowTransparent={allowTransparent}
              onChange={(value) => {
                field.onChange(value);
                field.onBlur();
              }}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const booleanField = <TName extends StyleName>(
    name: TName,
    nullable = false,
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            {nullable ? (
              <BooleanSelect
                className="w-full"
                disabled={loading}
                nullable
                nullableText={t("pages.headers.form.inheritDefault")}
                value={(field.value as boolean | null | undefined) ?? undefined}
                placeholder={t("pages.headers.form.inheritDefault")}
                onValueChange={(value) => {
                  field.onChange(value);
                  field.onBlur();
                }}
              />
            ) : (
              <BooleanSelect
                className="w-full"
                disabled={loading}
                value={(field.value as boolean | null | undefined) ?? undefined}
                onValueChange={(value) => {
                  field.onChange(value);
                  field.onBlur();
                }}
              />
            )}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const logoField = (name: StyleName, inherit = false) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <AssetSelectorInput
              value={field.value as string | null | undefined}
              disabled={loading}
              placeholder={t(
                inherit
                  ? "pages.headers.form.inheritDefault"
                  : "pages.headers.form.logo.placeholder",
              )}
              accept="image/*"
              onChange={(value) => {
                field.onChange(value);
                field.onBlur();
              }}
              onBlur={field.onBlur}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const enumField = (
    name: StyleName,
    options: { label: string; value: string }[],
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <Combobox
              allowClear
              values={options}
              placeholder={
                name.startsWith("menuButton.") &&
                (name.includes(".scrolled.") || name.includes(".mobile."))
                  ? t("pages.headers.form.inherit")
                  : undefined
              }
              className="w-full"
              value={(field.value as string | null | undefined) ?? undefined}
              onItemSelect={(val) => {
                field.onChange(val);
                field.onBlur();
              }}
              disabled={loading}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const logoTextField = (name: StyleName) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <InputGroup>
              <InputGroupInput className="[&>span]:w-full [&>span>span[aria-hidden=true]]:self-center [&>span>span[aria-hidden=true]]:px-2 [&>span>span[aria-hidden=true]]:text-base sm:[&>span>span[aria-hidden=true]]:text-sm">
                <EditableText
                  key={logoTextEditorKeys[name] ?? 0}
                  value={
                    (Array.isArray(field.value) ||
                    typeof field.value === "string"
                      ? field.value
                      : "") as React.ComponentProps<
                      typeof EditableText
                    >["value"]
                  }
                  onChange={(value) => {
                    field.onChange(
                      bodyTextToString(value).trim() ? value : undefined,
                    );
                  }}
                  className={cn(
                    "block h-auto min-h-9 w-full overflow-x-auto whitespace-nowrap rounded-md border border-input p-2 text-base sm:text-sm",
                    InputGroupInputClasses({ variant: "suffix" }),
                  )}
                  disabled={loading}
                  inline
                />
              </InputGroupInput>
              <InputGroupAddon>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  className={cn(
                    InputGroupAddonClasses({ variant: "suffix" }),
                    "h-auto self-stretch",
                  )}
                  onClick={() => {
                    field.onChange(undefined);
                    setLogoTextEditorKeys((keys) => ({
                      ...keys,
                      [name]: (keys[name] ?? 0) + 1,
                    }));

                    field.onBlur();
                  }}
                >
                  <X className="w-4 h-4" />
                </Button>
              </InputGroupAddon>
            </InputGroup>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const widthField = (
    prefix: "" | "scrolled." | "mobile." | "mobile.scrolled.",
  ) => (
    <div className="space-y-2">
      {(prefix.startsWith("mobile")
        ? (["base"] as const)
        : (["base", "xl"] as const)
      ).map((breakpoint) => (
        <FormField
          key={breakpoint}
          control={form.control}
          name={`${prefix}width.${breakpoint}` as FieldPath<PageFormValues>}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">
                {breakpoint === "base"
                  ? t("pages.headers.form.widthDefault")
                  : t(`pages.headers.form.widthBreakpoints.${breakpoint}`)}
              </FormLabel>
              <InputGroup>
                <FormControl>
                  <Input
                    type="number"
                    className={cn(
                      "min-w-0",
                      InputGroupInputClasses({ variant: "suffix" }),
                    )}
                    min={0}
                    max={
                      (field.value as { unit?: string } | undefined)?.unit ===
                      "%"
                        ? 100
                        : 10000
                    }
                    step="any"
                    value={
                      (field.value as { value?: number } | undefined)?.value ??
                      ""
                    }
                    placeholder={`${t("pages.headers.form.inheritDefault")} (${resolveHeaderWidth(watchedConfig, { base: prefix.startsWith("mobile") ? 0 : 1024, xl: 1280 }[breakpoint], prefix.includes("scrolled"), prefix.startsWith("mobile")) ?? "100%"})`}
                    disabled={loading}
                    onChange={(event) =>
                      field.onChange({
                        value:
                          event.target.value === ""
                            ? undefined
                            : Number(event.target.value),
                        unit:
                          (field.value as { unit?: string } | undefined)
                            ?.unit ?? "px",
                      })
                    }
                    onBlur={field.onBlur}
                  />
                </FormControl>
                <Select
                  value={
                    (field.value as { unit?: string } | undefined)?.unit ?? "px"
                  }
                  disabled={loading}
                  onValueChange={(unit) => {
                    const value = (
                      field.value as { value?: number } | undefined
                    )?.value;

                    field.onChange({
                      value:
                        unit === "%" && value !== undefined
                          ? Math.min(value, 100)
                          : value,
                      unit,
                    });
                  }}
                >
                  <SelectTrigger
                    className="w-20 shrink-0 rounded-none border-r-0"
                    aria-label={t("pages.headers.form.widthUnit")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="px">px</SelectItem>
                    <SelectItem value="%">%</SelectItem>
                  </SelectContent>
                </Select>
                <InputGroupAddon
                  className={cn(
                    InputGroupAddonClasses({ variant: "suffix" }),
                    "px-1",
                  )}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={loading || !field.value}
                    aria-label={t("pages.headers.form.resetOverride")}
                    onClick={() => field.onChange(undefined)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </InputGroupAddon>
              </InputGroup>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
    </div>
  );

  const radiusField = (
    name:
      | "borderRadius"
      | "scrolled.borderRadius"
      | "mobile.borderRadius"
      | "mobile.scrolled.borderRadius",
    inherit: boolean,
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <Select
              value={
                !inherit && field.value === "none"
                  ? "inherit"
                  : (field.value ?? "inherit")
              }
              disabled={loading}
              onValueChange={(value) =>
                field.onChange(value === "inherit" ? undefined : value)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inherit">
                  {inherit
                    ? t("pages.headers.form.inheritDefault")
                    : t("pages.headers.form.radiusOff")}
                </SelectItem>
                {pageHeaderBorderRadius
                  .filter((radius) => inherit || radius !== "none")
                  .map((radius) => (
                    <SelectItem key={radius} value={radius}>
                      {radius === "none"
                        ? t("pages.headers.form.radiusOff")
                        : t(`pages.headers.form.radiusSizes.${radius}`)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const offsetField = (
    name:
      | "topOffset"
      | "scrolled.topOffset"
      | "mobile.topOffset"
      | "mobile.scrolled.topOffset",
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <InputGroup>
              <Input
                type="number"
                min={0}
                className={InputGroupInputClasses({ variant: "suffix" })}
                value={field.value ?? ""}
                placeholder={`${t("pages.headers.form.inheritDefault")} (${resolveHeaderStyle(watchedConfig, name.includes("scrolled"), name.startsWith("mobile")).topOffset ?? 0}px)`}
                disabled={loading}
                onChange={(event) =>
                  field.onChange(
                    event.target.value === ""
                      ? undefined
                      : Number(event.target.value),
                  )
                }
                onBlur={field.onBlur}
              />
              <InputGroupAddon
                className={cn(
                  InputGroupAddonClasses({ variant: "suffix" }),
                  "px-2",
                )}
              >
                px{" "}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={loading || field.value === undefined}
                  aria-label={t("pages.headers.form.resetOverride")}
                  onClick={() => field.onChange(undefined)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </InputGroupAddon>
            </InputGroup>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const menuButtonClassField = (
    name:
      | "menuButton.className"
      | "menuButton.scrolled.className"
      | "menuButton.mobile.className"
      | "menuButton.mobile.scrolled.className",
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <Input
              value={field.value ?? ""}
              disabled={loading}
              placeholder={
                name === "menuButton.className"
                  ? t("pages.headers.form.inheritDefault")
                  : t("pages.headers.form.inherit")
              }
              onChange={(event) =>
                field.onChange(event.target.value || undefined)
              }
              onBlur={field.onBlur}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const rowLabels = {
    showScrolled,
    restLabel: t("pages.headers.form.defaultColumn"),
    scrolledLabel: t("pages.headers.form.onScrollColumn"),
    mobileLabel: t("pages.headers.form.mobileColumn"),
    mobileScrolledLabel: t("pages.headers.form.mobileOnScrollColumn"),
  };

  const menuButtonVariantOptions = ButtonVariants.map((value) => ({
    value,
    label: t(`menuItem.buttonVariants.${value}`),
  }));

  const menuButtonSizeOptions = ButtonSizes.map((value) => ({
    value,
    label: t(`menuItem.sizes.${value}`),
  }));

  const logoSizeOptions = pageHeaderLogoSize.map((size) => ({
    label: t(`pages.headers.form.logoSize.values.${size}`),
    value: size,
  }));

  const logoNameFontSizeOptions = pageHeaderLogoNameFontSize.map((size) => ({
    label: t(`pages.headers.form.logoNameFontSize.values.${size}`),
    value: size,
  }));

  const logoNameFontWeightOptions = pageHeaderLogoNameFontWeight.map(
    (size) => ({
      label: t(`pages.headers.form.logoNameFontWeight.values.${size}`),
      value: size,
    }),
  );

  return (
    <Form {...form}>
      <div className="flex flex-1 flex-col gap-4">
        <Breadcrumbs items={breadcrumbItems} />
        <PageHeader
          text={
            <div className="my-2 w-full min-w-0">
              <NameIdentityBar
                layout="inline"
                loading={loading}
                isNew={!initialData?._id}
                label={t("pages.headers.form.name")}
                placeholder={t("pages.headers.form.namePlaceholder")}
                description={t("pages.headers.form.nameTooltip")}
              />
            </div>
          }
        />
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="relative w-full space-y-8"
        >
          <div className="flex flex-col gap-2">
            <div className="flex flex-row flex-wrap items-center justify-between gap-2">
              <FormLabel>{t("pages.headers.form.preview.label")}</FormLabel>
              <div className="flex flex-wrap gap-2">
                <RadioButtonGroup
                  joined
                  value={previewMobile ? "mobile" : "desktop"}
                  onValueChange={(value) =>
                    setPreviewMobile(value === "mobile")
                  }
                >
                  <RadioButtonGroupItem value="desktop" size="sm">
                    {t("pages.headers.form.preview.desktop")}
                  </RadioButtonGroupItem>
                  <RadioButtonGroupItem value="mobile" size="sm">
                    {t("pages.headers.form.preview.mobile")}
                  </RadioButtonGroupItem>
                </RadioButtonGroup>
                <RadioButtonGroup
                  joined
                  value={previewScrolled ? "scrolled" : "rest"}
                  onValueChange={(value) =>
                    setPreviewScrolled(value === "scrolled")
                  }
                >
                  <RadioButtonGroupItem value="rest" size="sm">
                    {t("pages.headers.form.preview.rest")}
                  </RadioButtonGroupItem>
                  <RadioButtonGroupItem
                    value="scrolled"
                    size="sm"
                    disabled={!showScrolled}
                  >
                    {t("pages.headers.form.preview.scrolled")}
                  </RadioButtonGroupItem>
                </RadioButtonGroup>
              </div>
            </div>
            <div
              className={cn(
                "relative overflow-hidden rounded-xl border border-border bg-muted/40 min-h-40",
                previewMobile ? "mx-auto w-full max-w-sm" : "overflow-auto",
              )}
            >
              <div
                className="absolute inset-0 bg-gradient-to-br from-primary/30 via-muted to-secondary/40"
                aria-hidden
              />
              <div className="relative min-h-40 pt-0">
                <Header
                  name={brandName}
                  logo={brandLogo}
                  config={watchedConfig as PageHeaderUpdateModel}
                  forceScrolled={showScrolled ? previewScrolled : false}
                  forceMobile={previewMobile}
                  preview
                  className={cn(!previewMobile && "max-md:min-w-[1200px]")}
                />
                <div className="px-6 py-16 text-sm text-muted-foreground pointer-events-none select-none">
                  &nbsp;
                </div>
              </div>
            </div>
          </div>

          <Tabs defaultValue="style" className="min-w-0 space-y-4">
            <ResponsiveTabsList className="w-full flex flex-row gap-2">
              <TabsTrigger value="style">
                {t("pages.headers.form.tabs.style")}
              </TabsTrigger>
              <TabsTrigger value="items">
                {t("pages.headers.form.tabs.items")}
              </TabsTrigger>
            </ResponsiveTabsList>

            <TabsContent value="style" className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="position"
                render={({ field }) => (
                  <FormItem className="flex flex-col gap-2 border rounded-lg p-4">
                    <FormLabel>
                      {t("pages.headers.form.position.label")}
                    </FormLabel>
                    <FormControl>
                      <Combobox
                        values={positionValues}
                        className="w-full"
                        value={field.value ?? position}
                        onItemSelect={(val) => {
                          field.onChange(val);
                          form.setValue("sticky", val === "sticky");
                          if (val === "static") {
                            setPreviewScrolled(false);
                          }

                          field.onBlur();
                        }}
                        disabled={loading}
                      />
                    </FormControl>
                    <FormDescription>
                      {t("pages.headers.form.position.tooltip")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="allowContentAbove"
                render={({ field }) => (
                  <SwitchCardFormItem
                    label={t("pages.headers.form.allowContentAbove")}
                    description={t(
                      "pages.headers.form.allowContentAboveDescription",
                    )}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={loading}
                  />
                )}
              />
              {position !== "static" && (
                <RestScrollRow
                  {...rowLabels}
                  label={t("pages.headers.form.topOffset")}
                  description={t("pages.headers.form.topOffsetDescription")}
                  rest={offsetField("topOffset")}
                  scrolled={offsetField("scrolled.topOffset")}
                  mobile={offsetField("mobile.topOffset")}
                  mobileScrolled={offsetField("mobile.scrolled.topOffset")}
                />
              )}
              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.backgroundColor.label")}
                description={t("pages.headers.form.backgroundColor.tooltip")}
                rest={colorField("backgroundColor")}
                scrolled={colorField("scrolled.backgroundColor")}
                mobile={colorField("mobile.backgroundColor")}
                mobileScrolled={colorField("mobile.scrolled.backgroundColor")}
              />

              {showScrolled && (
                <RestScrollRow
                  {...rowLabels}
                  label={t("pages.headers.form.backdropBlur")}
                  description={t("pages.headers.form.backdropBlurDescription")}
                  rest={booleanField("backdropBlur")}
                  scrolled={booleanField("scrolled.backdropBlur", true)}
                  mobile={booleanField("mobile.backdropBlur", true)}
                  mobileScrolled={booleanField(
                    "mobile.scrolled.backdropBlur",
                    true,
                  )}
                />
              )}

              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.headerShadow")}
                description={t("pages.headers.form.headerShadowDescription")}
                rest={booleanField("shadow")}
                scrolled={booleanField("scrolled.shadow", true)}
                mobile={booleanField("mobile.shadow", true)}
                mobileScrolled={booleanField("mobile.scrolled.shadow", true)}
              />
              {position !== "static" && (
                <FormField
                  control={form.control}
                  name="useCustomWidth"
                  render={({ field }) => (
                    <SwitchCardFormItem
                      label={t("pages.headers.form.headerWidth")}
                      description={t(
                        "pages.headers.form.headerWidthDescription",
                      )}
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={loading}
                    >
                      {field.value && (
                        <>
                          <RestScrollRow
                            {...rowLabels}
                            rest={widthField("")}
                            scrolled={widthField("scrolled.")}
                            mobile={widthField("mobile.")}
                            mobileScrolled={widthField("mobile.scrolled.")}
                            className="mt-2 border-none p-0 rounded-none"
                          />
                          <RestScrollRow
                            {...rowLabels}
                            label={t("pages.headers.form.cornerRadius")}
                            rest={radiusField("borderRadius", false)}
                            scrolled={radiusField(
                              "scrolled.borderRadius",
                              true,
                            )}
                            mobile={radiusField("mobile.borderRadius", true)}
                            mobileScrolled={radiusField(
                              "mobile.scrolled.borderRadius",
                              true,
                            )}
                            className="mt-2 border-none p-0 rounded-none"
                          />
                        </>
                      )}
                    </SwitchCardFormItem>
                  )}
                />
              )}
              <FormField
                control={form.control}
                name="fullWidthContent"
                render={({ field }) => (
                  <SwitchCardFormItem
                    label={t("pages.headers.form.fullWidth")}
                    description={t("pages.headers.form.fullWidthDescription")}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={loading}
                  />
                )}
              />
              <FormField
                control={form.control}
                name="collapseMenuOnOverflow"
                render={({ field }) => (
                  <SwitchCardFormItem
                    label={t("pages.headers.form.collapseMenuOnOverflow")}
                    description={t(
                      "pages.headers.form.collapseMenuOnOverflowDescription",
                    )}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={loading}
                  >
                    {field.value && (
                      <FormField
                        control={form.control}
                        name="collapsedMenuBehavior"
                        render={({ field: behavior }) => (
                          <FormItem>
                            <FormLabel>
                              {t(
                                "pages.headers.form.collapsedMenuBehavior.label",
                              )}
                            </FormLabel>
                            <FormControl>
                              <Select
                                value={behavior.value ?? "drawer"}
                                onValueChange={behavior.onChange}
                                disabled={loading}
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {pageHeaderCollapsedMenuBehavior.map(
                                    (value) => (
                                      <SelectItem key={value} value={value}>
                                        {t(
                                          `pages.headers.form.collapsedMenuBehavior.${value}`,
                                        )}
                                      </SelectItem>
                                    ),
                                  )}
                                </SelectContent>
                              </Select>
                            </FormControl>
                            <FormDescription>
                              {t(
                                "pages.headers.form.collapsedMenuBehavior.description",
                              )}
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                  </SwitchCardFormItem>
                )}
              />
              <FormField
                control={form.control}
                name="useCustomMenuButton"
                render={({ field }) => (
                  <SwitchCardFormItem
                    label={t("pages.headers.form.menuButtonStyle")}
                    description={t(
                      "pages.headers.form.menuButtonStyleDescription",
                    )}
                    checked={field.value ?? Boolean(watchedConfig?.menuButton)}
                    onCheckedChange={field.onChange}
                    disabled={loading}
                  >
                    {(field.value ?? Boolean(watchedConfig?.menuButton)) && (
                      <div className="flex flex-col gap-4 pt-2">
                        <RestScrollRow
                          {...rowLabels}
                          label={t("menuItem.fields.variant")}
                          rest={enumField(
                            "menuButton.variant",
                            menuButtonVariantOptions,
                          )}
                          scrolled={enumField(
                            "menuButton.scrolled.variant",
                            menuButtonVariantOptions,
                          )}
                          mobile={enumField(
                            "menuButton.mobile.variant",
                            menuButtonVariantOptions,
                          )}
                          mobileScrolled={enumField(
                            "menuButton.mobile.scrolled.variant",
                            menuButtonVariantOptions,
                          )}
                          className="border-0 p-0"
                        />
                        <RestScrollRow
                          {...rowLabels}
                          label={t("menuItem.fields.size")}
                          rest={enumField(
                            "menuButton.size",
                            menuButtonSizeOptions,
                          )}
                          scrolled={enumField(
                            "menuButton.scrolled.size",
                            menuButtonSizeOptions,
                          )}
                          mobile={enumField(
                            "menuButton.mobile.size",
                            menuButtonSizeOptions,
                          )}
                          mobileScrolled={enumField(
                            "menuButton.mobile.scrolled.size",
                            menuButtonSizeOptions,
                          )}
                          className="border-0 p-0"
                        />
                        <RestScrollRow
                          {...rowLabels}
                          label={t("menuItem.fields.textColor")}
                          rest={colorField("menuButton.textColor", false)}
                          scrolled={colorField(
                            "menuButton.scrolled.textColor",
                            false,
                          )}
                          mobile={colorField(
                            "menuButton.mobile.textColor",
                            false,
                          )}
                          mobileScrolled={colorField(
                            "menuButton.mobile.scrolled.textColor",
                            false,
                          )}
                          className="border-0 p-0"
                        />
                        <RestScrollRow
                          {...rowLabels}
                          label={t("menuItem.fields.additionalClasses")}
                          rest={menuButtonClassField("menuButton.className")}
                          scrolled={menuButtonClassField(
                            "menuButton.scrolled.className",
                          )}
                          mobile={menuButtonClassField(
                            "menuButton.mobile.className",
                          )}
                          mobileScrolled={menuButtonClassField(
                            "menuButton.mobile.scrolled.className",
                          )}
                          className="border-0 p-0"
                        />
                      </div>
                    )}
                  </SwitchCardFormItem>
                )}
              />
              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.textColor.label")}
                description={t("pages.headers.form.textColor.tooltip")}
                rest={colorField("textColor", false)}
                scrolled={colorField("scrolled.textColor", false)}
                mobile={colorField("mobile.textColor", false)}
                mobileScrolled={colorField("mobile.scrolled.textColor", false)}
              />

              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.showLogo")}
                description={t("pages.headers.form.showLogoDescription")}
                rest={booleanField("showLogo")}
                scrolled={booleanField("scrolled.showLogo", true)}
                mobile={booleanField("mobile.showLogo", true)}
                mobileScrolled={booleanField("mobile.scrolled.showLogo", true)}
              />

              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.logo.label")}
                description={t("pages.headers.form.logo.tooltip")}
                rest={logoField("logo")}
                scrolled={logoField("scrolled.logo", true)}
                mobile={logoField("mobile.logo", true)}
                mobileScrolled={logoField("mobile.scrolled.logo", true)}
              />

              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.logoSize.label")}
                description={t("pages.headers.form.logoSize.tooltip")}
                rest={enumField("logoSize", logoSizeOptions)}
                scrolled={enumField("scrolled.logoSize", logoSizeOptions)}
                mobile={enumField("mobile.logoSize", logoSizeOptions)}
                mobileScrolled={enumField(
                  "mobile.scrolled.logoSize",
                  logoSizeOptions,
                )}
              />

              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.hideName")}
                description={t("pages.headers.form.hideNameDescription")}
                rest={booleanField("hideName")}
                scrolled={booleanField("scrolled.hideName", true)}
                mobile={booleanField("mobile.hideName", true)}
                mobileScrolled={booleanField("mobile.scrolled.hideName", true)}
              />

              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.logoNameFontSize.label")}
                description={t("pages.headers.form.logoNameFontSize.tooltip")}
                rest={enumField("logoNameFontSize", logoNameFontSizeOptions)}
                scrolled={enumField(
                  "scrolled.logoNameFontSize",
                  logoNameFontSizeOptions,
                )}
                mobile={enumField(
                  "mobile.logoNameFontSize",
                  logoNameFontSizeOptions,
                )}
                mobileScrolled={enumField(
                  "mobile.scrolled.logoNameFontSize",
                  logoNameFontSizeOptions,
                )}
              />

              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.logoNameFontWeight.label")}
                description={t("pages.headers.form.logoNameFontWeight.tooltip")}
                rest={enumField(
                  "logoNameFontWeight",
                  logoNameFontWeightOptions,
                )}
                scrolled={enumField(
                  "scrolled.logoNameFontWeight",
                  logoNameFontWeightOptions,
                )}
                mobile={enumField(
                  "mobile.logoNameFontWeight",
                  logoNameFontWeightOptions,
                )}
                mobileScrolled={enumField(
                  "mobile.scrolled.logoNameFontWeight",
                  logoNameFontWeightOptions,
                )}
              />

              <RestScrollRow
                {...rowLabels}
                label={t("pages.headers.form.customLogoText.label")}
                description={t("pages.headers.form.customLogoText.tooltip")}
                rest={logoTextField("customLogoText")}
                scrolled={logoTextField("scrolled.customLogoText")}
                mobile={logoTextField("mobile.customLogoText")}
                mobileScrolled={logoTextField("mobile.scrolled.customLogoText")}
              />
            </TabsContent>

            <TabsContent value="items">
              <Sortable
                title={t("pages.headers.form.menu")}
                ids={ids}
                onSort={sort}
                onAdd={addNew}
                allCollapsed={allMenuItemsCollapsed}
                collapse={toggleAllMenuItems}
              >
                <div className="flex flex-grow flex-col gap-4">
                  {fields.map((item, index) => {
                    return (
                      <MenuItemCard
                        supportsSubmenus
                        enableScrolledOverrides={showScrolled}
                        enableMobileOverrides
                        form={form}
                        item={item}
                        key={item.id}
                        name={`menu.${index}`}
                        disabled={loading}
                        collapsed={isMenuItemCollapsed(item.id)}
                        onCollapsedChange={() => toggleMenuItem(item.id)}
                        remove={() => remove(index)}
                        update={(newValue) => update(index, newValue)}
                      />
                    );
                  })}
                </div>
              </Sortable>
            </TabsContent>
          </Tabs>

          <SaveButton form={form} disabled={loading} />
        </form>
      </div>
    </Form>
  );
};
