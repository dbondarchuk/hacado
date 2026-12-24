"use client";

import {
  applyProposalFieldsToForm,
  useAvoFormSurface,
} from "@/components/admin/avo";
import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { customersApi } from "@hacado/api-sdk/admin/customers";
import { giftCardsApi } from "@hacado/api-sdk/admin/gift-cards";
import { paymentsApi } from "@hacado/api-sdk/admin/payments";
import { AdminApiError } from "@hacado/api-sdk/admin/utils";
import { AvailableApps } from "@hacado/app-store";
import { useI18n } from "@hacado/i18n/client";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import {
  getGiftCardSchemaWithUniqueCheck,
  GiftCardListModel,
  InPersonPaymentMethod,
  inPersonPaymentMethod,
  paymentLinkPaymentMethod,
} from "@hacado/types/booking";
import {
  SmsConsentAttest,
  useCustomerPhoneSmsConsent,
} from "@hacado/ui-admin-kit/sms-consent-attest";
import { CustomerSelector } from "@hacado/ui-admin/customer-selector";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { Alert, AlertDescription } from "@hacado/ui/alert";
import { Button } from "@hacado/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@hacado/ui/card";
import { cn } from "@hacado/ui/cn";
import { useConfig, useCurrencySymbol } from "@hacado/ui/context";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormLabelWithRequiredIndicator,
  FormMessage,
} from "@hacado/ui/form";
import { use12HourFormat, useDebounceCacheFn } from "@hacado/ui/hooks";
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
import { toast, toastPromise } from "@hacado/ui/sonner";
import { DateTimePicker } from "@hacado/ui/time-picker";
import {
  TooltipResponsive,
  TooltipResponsiveContent,
  TooltipResponsiveTrigger,
} from "@hacado/ui/tooltip-responsive";
import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, Dices } from "lucide-react";
import { DateTime } from "luxon";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";

const minDate = DateTime.now().plus({ days: 1 }).startOf("day").toJSDate();

const generateGiftCardCode = () => {
  return (
    Math.random().toString(36).substring(2, 5).toUpperCase() +
    "-" +
    Math.random().toString(36).substring(2, 5).toUpperCase() +
    "-" +
    Math.random().toString(36).substring(2, 5).toUpperCase()
  );
};

const defaultCode = generateGiftCardCode();
const noDestinations: string[] = [];

const uniqueNonEmpty = (values: (string | null | undefined)[]) => [
  ...new Set(values.filter((value): value is string => !!value)),
];

type PaymentLinkApp = { _id: string; name: string };

export const GiftCardForm: React.FC<{
  initialData?: GiftCardListModel;
}> = ({ initialData }) => {
  const t = useI18n("admin");
  const tRoot = useI18n();
  const currencySymbol = useCurrencySymbol();
  const { country } = useConfig();
  const uses12HourFormat = use12HourFormat();
  const [paymentLinkApps, setPaymentLinkApps] = useState<PaymentLinkApp[]>([]);
  const [emailDestinations, setEmailDestinations] = useState<string[]>([]);
  const [phoneDestinations, setPhoneDestinations] = useState<string[]>([]);

  const cachedGiftCardCodeCheck = useDebounceCacheFn(
    giftCardsApi.checkGiftCardCodeUnique,
    300,
  );

  const formSchema = useMemo(() => {
    const schema = getGiftCardSchemaWithUniqueCheck(
      (code) => cachedGiftCardCodeCheck(code, initialData?._id),
      "validation.giftCard.code.unique" satisfies BaseAllKeys,
      !initialData?._id,
    );

    if (!initialData?._id) {
      return schema
        .extend({
          paymentMethod: z.enum(
            [...inPersonPaymentMethod, ...paymentLinkPaymentMethod],
            {
              error: "validation.giftCard.paymentMethod.required",
            },
          ),
          paymentLinkAppId: z.string().optional(),
          channel: z.enum(["email", "sms", "copy"]).optional(),
          to: z.string().optional(),
        })
        .superRefine((data, ctx) => {
          if (data.paymentMethod !== "payment-link") {
            return;
          }

          if (!data.paymentLinkAppId) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ["paymentLinkAppId"],
              message:
                "validation.payments.paymentLinkAppId.required" satisfies BaseAllKeys,
            });
          }

          if (
            (data.channel === "email" || data.channel === "sms") &&
            (!data.to || data.to.trim().length === 0)
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ["to"],
              message: "validation.payments.to.required" satisfies BaseAllKeys,
            });
          }
        });
    }

    return schema;
  }, [cachedGiftCardCodeCheck, initialData?._id]);

  type FormValues = z.infer<typeof formSchema> & {
    paymentMethod?: string;
    paymentLinkAppId?: string;
    channel?: "email" | "sms" | "copy";
    to?: string;
  };

  const [loading, setLoading] = useState(false);
  const [smsConsent, setSmsConsent] = useState(false);
  const router = useRouter();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "all",
    reValidateMode: "onChange",
    defaultValues: initialData || {
      code: defaultCode,
      amount: 50,
      paymentMethod: "cash",
      channel: "copy",
    },
  });

  const paymentMethod = form.watch("paymentMethod");
  const channel = form.watch("channel");
  const customerId = form.watch("customerId");
  const smsTo = form.watch("to");
  const [giftCardCode, giftCardAmount] = form.watch(["code", "amount"]);
  const giftCardId = initialData?._id;
  const sendingSms =
    !initialData?._id && paymentMethod === "payment-link" && channel === "sms";

  useAvoFormSurface(
    {
      surface: "catalog",
      entityType: "giftCard",
      entityId: giftCardId ?? null,
      mode: giftCardId ? "edit" : "create",
      getSummary: () => ({
        code: giftCardCode || undefined,
        amount: giftCardAmount ?? undefined,
        customerId: customerId || undefined,
        paymentMethod: paymentMethod || undefined,
        channel: channel || undefined,
      }),
      fillForm: (proposal: AvoProposal) => {
        if (proposal.kind !== "catalog") return;

        const payload = proposal.payload;
        if (!payload || typeof payload !== "object") return;

        const record = payload as Record<string, unknown>;
        const entityType =
          typeof record.entityType === "string" ? record.entityType : undefined;

        if (entityType && entityType !== "giftCard") return;

        applyProposalFieldsToForm(
          form.setValue as (
            name: string,
            value: unknown,
            options?: object,
          ) => void,
          record,
          ["code", "amount", "customerId", "paymentMethod", "channel", "to"],
        );

        const expiresAt = record.expiresAt;
        if (typeof expiresAt === "string" || expiresAt instanceof Date) {
          const parsed =
            expiresAt instanceof Date ? expiresAt : new Date(expiresAt);

          if (!Number.isNaN(parsed.getTime())) {
            form.setValue("expiresAt", parsed, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }
        }
      },
    },
    [
      giftCardId,
      giftCardCode,
      giftCardAmount,
      customerId,
      paymentMethod,
      channel,
    ],
  );

  const smsConsentStatus = useCustomerPhoneSmsConsent(
    sendingSms ? customerId : undefined,
    sendingSms ? smsTo : undefined,
  );

  const smsBlocked =
    sendingSms &&
    !(
      smsConsentStatus === "consented" ||
      (smsConsentStatus === "missing" && smsConsent)
    );

  const isPendingPaymentLink =
    !!initialData?._id &&
    initialData.payment?.method === "payment-link" &&
    initialData.payment?.status === "pending";

  const disableAmountUpdate = useMemo(() => {
    if (!initialData?._id) {
      return false;
    }

    return !isPendingPaymentLink;
  }, [initialData?._id, isPendingPaymentLink]);

  useEffect(() => {
    if (initialData?._id) {
      return;
    }

    void paymentsApi
      .listPaymentLinkApps()
      .then((result) => setPaymentLinkApps(result.items))
      .catch(() => setPaymentLinkApps([]));
  }, [initialData?._id]);

  useEffect(() => {
    if (paymentLinkApps.length === 1) {
      form.setValue("paymentLinkAppId", paymentLinkApps[0]._id);
    }
  }, [paymentLinkApps, form]);

  const destinations =
    channel === "email"
      ? emailDestinations
      : channel === "sms"
        ? phoneDestinations
        : noDestinations;

  useEffect(() => {
    if (initialData?._id || !customerId) {
      setEmailDestinations([]);
      setPhoneDestinations([]);
      return;
    }

    let cancelled = false;
    customersApi
      .getCustomer(customerId)
      .then((customer) => {
        if (cancelled) {
          return;
        }

        setEmailDestinations(
          uniqueNonEmpty([customer.email, ...(customer.knownEmails ?? [])]),
        );

        setPhoneDestinations(
          uniqueNonEmpty([customer.phone, ...(customer.knownPhones ?? [])]),
        );
      })
      .catch((error) => {
        console.error(error);
        if (!cancelled) {
          setEmailDestinations([]);
          setPhoneDestinations([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialData?._id, customerId]);

  useEffect(() => {
    if (paymentMethod !== "payment-link") {
      return;
    }

    if (channel === "email" && emailDestinations.length === 0) {
      form.setValue("channel", "copy");
      form.setValue("to", undefined);
      return;
    }

    if (channel === "sms" && phoneDestinations.length === 0) {
      form.setValue("channel", "copy");
      form.setValue("to", undefined);
      return;
    }

    if (channel === "copy") {
      if (form.getValues("to")) {
        form.setValue("to", undefined);
      }

      return;
    }

    if (destinations.length === 1) {
      form.setValue("to", destinations[0], { shouldValidate: true });
    } else if (
      destinations.length > 1 &&
      !destinations.includes(form.getValues("to") ?? "")
    ) {
      form.setValue("to", destinations[0], { shouldValidate: true });
    }
  }, [
    paymentMethod,
    channel,
    destinations,
    emailDestinations.length,
    phoneDestinations.length,
    form,
  ]);

  useEffect(() => {
    setSmsConsent(false);
  }, [smsTo]);

  const onSubmit = async (data: FormValues) => {
    try {
      setLoading(true);

      const fn = async () => {
        if (!initialData?._id) {
          if (!("paymentMethod" in data) || !data.paymentMethod) {
            throw new Error("Payment method is required");
          }

          if (data.paymentMethod === "payment-link") {
            const result = await paymentsApi
              .createPaymentLink({
                amount: data.amount,
                customerId: data.customerId,
                description: "descriptions.giftCard",
                type: "payment",
                paymentLinkAppId: data.paymentLinkAppId!,
                channel: data.channel,
                to: data.to,
                smsConsent:
                  data.channel === "sms" && smsConsent ? true : undefined,
              })
              .catch(async (error) => {
                if (error instanceof AdminApiError) {
                  let code: string | undefined;
                  try {
                    const body = (await error.response.clone().json()) as {
                      code?: string;
                    };

                    code = body.code;
                  } catch {
                    // ignore parse errors
                  }

                  if (code) {
                    throw new Error(code);
                  }
                }

                throw error;
              });

            if (data.channel === "copy" && result.url) {
              try {
                await navigator.clipboard.writeText(result.url);
                toast.success(t("payment.card.linkCopied"));
              } catch (error) {
                console.error(error);
              }
            }

            await giftCardsApi.createGiftCard({
              code: data.code,
              amount: data.amount,
              expiresAt: data.expiresAt,
              customerId: data.customerId,
              paymentId: result.payment._id,
            });

            router.push(
              `/dashboard/catalog/gift-cards?id=${result.payment._id}`,
            );

            return;
          }

          const payment = await paymentsApi.addInstore({
            amount: data.amount,
            description: "giftCard",
            type: "payment",
            method: data.paymentMethod as InPersonPaymentMethod,
            paidAt: new Date(),
            customerId: data.customerId,
            disableUpdate: true,
          });

          await giftCardsApi.createGiftCard({
            code: data.code,
            amount: data.amount,
            expiresAt: data.expiresAt,
            customerId: data.customerId,
            paymentId: payment._id,
          });

          router.push(`/dashboard/catalog/gift-cards`);
        } else {
          await giftCardsApi.updateGiftCard(initialData._id, {
            code: data.code,
            amount: data.amount,
            expiresAt: data.expiresAt,
            customerId: data.customerId,
            paymentId: initialData.paymentId,
          });

          router.refresh();
        }
      };

      await toastPromise(fn(), {
        success: t(
          initialData?._id
            ? "catalog.giftCards.form.toasts.changesSaved"
            : "catalog.giftCards.form.toasts.created",
        ),
        error: (err) => {
          if (err instanceof Error && err.message === "payment_app_required") {
            return t("payment.toasts.paymentAppRequired");
          }

          if (err instanceof Error && err.message === "sms_consent_required") {
            return t("catalog.giftCards.form.toasts.smsConsentRequired");
          }

          return t("catalog.giftCards.form.toasts.requestError");
        },
      });
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="w-full space-y-8">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="border-b">
              <CardTitle variant="section">
                {t("catalog.giftCards.form.giftCard")}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabelWithRequiredIndicator required>
                      {t("catalog.giftCards.form.code.label")}
                    </FormLabelWithRequiredIndicator>

                    <FormControl>
                      <InputGroup>
                        <InputGroupAddon>
                          <TooltipResponsive>
                            <TooltipResponsiveTrigger
                              className={cn(
                                InputGroupAddonClasses({ variant: "prefix" }),
                                "px-2",
                              )}
                            >
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={loading || !!initialData?._id}
                                onClick={() => {
                                  field.onChange(generateGiftCardCode());
                                  field.onBlur();
                                  form.trigger("code");
                                }}
                              >
                                <Dices />
                              </Button>
                            </TooltipResponsiveTrigger>
                            <TooltipResponsiveContent>
                              {t("catalog.giftCards.form.code.tooltip")}
                            </TooltipResponsiveContent>
                          </TooltipResponsive>
                        </InputGroupAddon>
                        <InputGroupInput>
                          <Input
                            disabled={loading || !!initialData?._id}
                            placeholder={t(
                              "catalog.giftCards.form.code.placeholder",
                            )}
                            className={cn(
                              InputGroupInputClasses(),
                              InputGroupInputClasses({ variant: "prefix" }),
                              "flex-1",
                            )}
                            {...field}
                          />
                        </InputGroupInput>
                        <InputGroupAddon>
                          <TooltipResponsive>
                            <TooltipResponsiveTrigger
                              className={cn(InputGroupAddonClasses(), "px-2")}
                            >
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={!field.value}
                                onClick={() => {
                                  navigator.clipboard.writeText(field.value);
                                  toast.success(
                                    t("catalog.giftCards.form.code.copied"),
                                  );
                                }}
                              >
                                <Copy />
                              </Button>
                            </TooltipResponsiveTrigger>
                            <TooltipResponsiveContent>
                              {t(
                                "catalog.giftCards.form.code.copyToClipboardTooltip",
                              )}
                            </TooltipResponsiveContent>
                          </TooltipResponsive>
                        </InputGroupAddon>
                      </InputGroup>
                    </FormControl>
                    <FormDescription>
                      {t("catalog.giftCards.form.code.generateTooltip")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="border-b">
              <CardTitle variant="section">
                {t("catalog.giftCards.form.amountAndExpiry")}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabelWithRequiredIndicator required>
                      {t("catalog.giftCards.form.amount.label")}
                    </FormLabelWithRequiredIndicator>
                    <FormControl>
                      <InputGroup>
                        <InputGroupAddon
                          className={InputGroupAddonClasses({
                            variant: "prefix",
                          })}
                        >
                          {currencySymbol}
                        </InputGroupAddon>
                        <InputGroupInput>
                          <Input
                            disabled={loading || disableAmountUpdate}
                            placeholder={t(
                              "catalog.giftCards.form.amount.placeholder",
                            )}
                            type="number"
                            className={InputGroupInputClasses({
                              variant: "prefix",
                            })}
                            {...field}
                          />
                        </InputGroupInput>
                      </InputGroup>
                    </FormControl>
                    <FormDescription>
                      {t("catalog.giftCards.form.amount.tooltip")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="expiresAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("catalog.giftCards.form.expiresAt.label")}
                    </FormLabel>
                    <FormControl>
                      <DateTimePicker
                        disabled={loading}
                        clearable
                        use12HourFormat={uses12HourFormat}
                        min={minDate}
                        {...field}
                        onChange={(date) => {
                          field.onChange(date ?? null);
                          field.onBlur();
                        }}
                      />
                    </FormControl>
                    <FormDescription>
                      {t("catalog.giftCards.form.expiresAt.tooltip")}
                      <span className="block">{t("common.optional")}</span>
                    </FormDescription>
                    {(country === "US" || country === "CA") && (
                      <Alert variant="warning">
                        <AlertDescription>
                          {t(
                            country === "US"
                              ? "catalog.giftCards.form.expiresAt.warningUS"
                              : "catalog.giftCards.form.expiresAt.warningCA",
                          )}
                        </AlertDescription>
                      </Alert>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="border-b">
              <CardTitle variant="section">
                {t("catalog.giftCards.form.customerAndPayment")}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
              <FormField
                control={form.control}
                name="customerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabelWithRequiredIndicator required>
                      {t("catalog.giftCards.form.customerId.label")}
                    </FormLabelWithRequiredIndicator>
                    <FormControl>
                      <CustomerSelector
                        onItemSelect={(customerId) => {
                          field.onChange(customerId);
                          field.onBlur();
                        }}
                        value={field.value}
                        disabled={loading || !!initialData?._id}
                      />
                    </FormControl>
                    <FormDescription>
                      {t("catalog.giftCards.form.customerId.tooltip")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {!initialData?._id && (
                <>
                  <FormField
                    control={form.control}
                    name="paymentMethod"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabelWithRequiredIndicator required>
                          {t("catalog.giftCards.form.paymentMethod.label")}
                        </FormLabelWithRequiredIndicator>
                        <FormControl>
                          <Select
                            value={field.value}
                            onValueChange={(value) => {
                              field.onChange(value);
                              field.onBlur();
                              if (value === "payment-link") {
                                form.setValue("channel", "copy");
                                if (paymentLinkApps.length === 1) {
                                  form.setValue(
                                    "paymentLinkAppId",
                                    paymentLinkApps[0]._id,
                                  );
                                }
                              }
                            }}
                            disabled={loading}
                          >
                            <SelectTrigger>
                              <SelectValue
                                placeholder={t(
                                  "payment.addUpdatePayment.form.method.label",
                                )}
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {inPersonPaymentMethod.map((type) => (
                                <SelectItem value={type} key={type}>
                                  {t(
                                    `payment.addUpdatePayment.form.method.${type}`,
                                  )}
                                </SelectItem>
                              ))}
                              {paymentLinkApps.length > 0 && (
                                <SelectItem value="payment-link">
                                  {t(
                                    "payment.addUpdatePayment.form.method.payment-link",
                                  )}
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormDescription>
                          {t("catalog.giftCards.form.paymentMethod.tooltip")}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {paymentMethod === "payment-link" && (
                    <>
                      {paymentLinkApps.length >= 2 && (
                        <FormField
                          control={form.control}
                          name="paymentLinkAppId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabelWithRequiredIndicator required>
                                {t(
                                  "payment.addUpdatePayment.form.paymentLinkAppId.label",
                                )}
                              </FormLabelWithRequiredIndicator>
                              <FormControl>
                                <Select
                                  value={field.value}
                                  onValueChange={(value) => {
                                    field.onChange(value);
                                    field.onBlur();
                                  }}
                                  disabled={loading}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {paymentLinkApps.map((app) => {
                                      const Logo =
                                        AvailableApps[app.name]?.Logo;

                                      const displayName =
                                        AvailableApps[app.name]?.displayName;

                                      return (
                                        <SelectItem
                                          value={app._id}
                                          key={app._id}
                                        >
                                          <span className="flex items-center gap-2">
                                            {Logo ? (
                                              <Logo className="size-4" />
                                            ) : null}
                                            {displayName
                                              ? tRoot(displayName)
                                              : app.name}
                                          </span>
                                        </SelectItem>
                                      );
                                    })}
                                  </SelectContent>
                                </Select>
                              </FormControl>
                              <FormDescription>
                                {t(
                                  "catalog.giftCards.form.paymentLinkAppId.description",
                                )}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}
                      <FormField
                        control={form.control}
                        name="channel"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              {t("payment.addUpdatePayment.form.channel.label")}
                            </FormLabel>
                            <FormControl>
                              <Select
                                value={field.value ?? "copy"}
                                onValueChange={(value) => {
                                  field.onChange(value);
                                  field.onBlur();
                                }}
                                disabled={loading}
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem
                                    value="email"
                                    disabled={emailDestinations.length === 0}
                                  >
                                    {t(
                                      "payment.addUpdatePayment.form.channel.email",
                                    )}
                                  </SelectItem>
                                  <SelectItem
                                    value="sms"
                                    disabled={phoneDestinations.length === 0}
                                  >
                                    {t(
                                      "payment.addUpdatePayment.form.channel.sms",
                                    )}
                                  </SelectItem>
                                  <SelectItem value="copy">
                                    {t(
                                      "payment.addUpdatePayment.form.channel.copy",
                                    )}
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </FormControl>
                            {paymentLinkApps.length < 2 ? (
                              <FormDescription>
                                {t(
                                  "catalog.giftCards.form.channel.description",
                                )}
                              </FormDescription>
                            ) : null}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      {(channel === "email" || channel === "sms") && (
                        <FormField
                          control={form.control}
                          name="to"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabelWithRequiredIndicator required>
                                {t("payment.addUpdatePayment.form.to.label")}
                              </FormLabelWithRequiredIndicator>
                              <FormControl>
                                {destinations.length > 1 ? (
                                  <Select
                                    value={field.value}
                                    onValueChange={(value) => {
                                      field.onChange(value);
                                      field.onBlur();
                                    }}
                                    disabled={loading}
                                  >
                                    <SelectTrigger>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {destinations.map((destination) => (
                                        <SelectItem
                                          key={destination}
                                          value={destination}
                                        >
                                          {destination}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                ) : (
                                  <Input
                                    value={destinations[0] ?? ""}
                                    disabled
                                    readOnly
                                  />
                                )}
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}
                      {sendingSms ? (
                        <div className="md:col-span-2">
                          <SmsConsentAttest
                            id="gift-card-payment-link-sms-consent"
                            phone={smsTo}
                            status={smsConsentStatus}
                            checked={smsConsent}
                            disabled={loading}
                            onCheckedChange={setSmsConsent}
                            required
                          />
                        </div>
                      ) : null}
                    </>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
        <SaveButton form={form} disabled={smsBlocked} />
      </form>
    </Form>
  );
};
