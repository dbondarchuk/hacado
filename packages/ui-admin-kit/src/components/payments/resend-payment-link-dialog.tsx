"use client";

import { customersApi } from "@hacado/api-sdk/admin/customers";
import { paymentsApi } from "@hacado/api-sdk/admin/payments";
import { useI18n } from "@hacado/i18n/client";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import {
  hasSentPaymentLink,
  Payment,
  PaymentSummary,
} from "@hacado/types/booking";
import { Button } from "@hacado/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormLabelWithRequiredIndicator,
  FormMessage,
} from "@hacado/ui/form";
import { Input } from "@hacado/ui/input";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogDescription as DialogDescription,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  SmsConsentAttest,
  useCustomerPhoneSmsConsent,
} from "../sms-consent-attest";

const resendSchema = z.object({
  channel: z.enum(["email", "sms"]),
  to: z
    .string()
    .min(1, "validation.payments.to.required" satisfies BaseAllKeys),
});

type ResendFormValues = z.infer<typeof resendSchema>;

export type ResendPaymentLinkDialogProps = {
  payment: Payment | PaymentSummary;
  children: React.ReactNode | ((label: string) => React.ReactNode);
  onSuccess?: (payment: Payment) => void;
};

export const ResendPaymentLinkDialog = ({
  payment,
  children,
  onSuccess,
}: ResendPaymentLinkDialogProps) => {
  const t = useI18n("admin");
  const [open, setOpen] = useState(false);
  const [sentPaymentId, setSentPaymentId] = useState<string>();
  const wasSent = sentPaymentId === payment._id || hasSentPaymentLink(payment);
  const sendLabel = t(
    wasSent ? "payment.card.resendLink" : "payment.card.sendLink",
  );

  const [loading, setLoading] = useState(false);
  const [emailDestinations, setEmailDestinations] = useState<string[]>([]);
  const [phoneDestinations, setPhoneDestinations] = useState<string[]>([]);
  const [smsConsent, setSmsConsent] = useState(false);

  const form = useForm<ResendFormValues>({
    resolver: zodResolver(resendSchema),
    defaultValues: {
      channel: "email",
      to: "",
    },
    mode: "all",
  });

  const channel = form.watch("channel");
  const smsTo = form.watch("to");
  const smsConsentStatus = useCustomerPhoneSmsConsent(
    open && channel === "sms" ? payment.customerId : undefined,
    open && channel === "sms" ? smsTo : undefined,
  );

  const smsBlocked =
    channel === "sms" &&
    !(
      smsConsentStatus === "consented" ||
      (smsConsentStatus === "missing" && smsConsent)
    );

  const destinations =
    channel === "email" ? emailDestinations : phoneDestinations;

  useEffect(() => {
    if (!open) {
      return;
    }

    let cancelled = false;

    customersApi
      .getCustomer(payment.customerId)
      .then((customer) => {
        if (cancelled) {
          return;
        }

        const emails = [
          ...new Set(
            [customer.email, ...(customer.knownEmails ?? [])].filter(Boolean),
          ),
        ] as string[];

        const phones = [
          ...new Set(
            [customer.phone, ...(customer.knownPhones ?? [])].filter(Boolean),
          ),
        ] as string[];

        setEmailDestinations(emails);
        setPhoneDestinations(phones);

        const preferredChannel =
          emails.length > 0 ? "email" : phones.length > 0 ? "sms" : "email";

        const preferredDestinations =
          preferredChannel === "email" ? emails : phones;

        const preferredTo =
          (preferredChannel === "email"
            ? "sentToEmail" in payment
              ? payment.sentToEmail
              : undefined
            : "sentToPhone" in payment
              ? payment.sentToPhone
              : undefined) ||
          preferredDestinations[0] ||
          "";

        form.reset({
          channel: preferredChannel,
          to: preferredTo,
        });
      })
      .catch((error) => {
        console.error(error);
      });

    return () => {
      cancelled = true;
    };
  }, [open, payment, form]);

  useEffect(() => {
    if (!open) {
      return;
    }

    if (destinations.length === 1) {
      form.setValue("to", destinations[0], { shouldValidate: true });
    } else if (destinations.length === 0) {
      form.setValue("to", "", { shouldValidate: true });
    } else if (!destinations.includes(form.getValues("to"))) {
      form.setValue("to", destinations[0] ?? "", { shouldValidate: true });
    }
  }, [channel, destinations, form, open]);

  useEffect(() => {
    setSmsConsent(false);
  }, [smsTo]);

  const canSubmit = useMemo(
    () => destinations.length > 0 && !loading && !smsBlocked,
    [destinations.length, loading, smsBlocked],
  );

  const onDialogOpenChange = (next: boolean) => {
    if (!next && loading) {
      return;
    }

    setOpen(next);
  };

  const onSubmit = async (data: ResendFormValues) => {
    try {
      setLoading(true);
      const result = await toastPromise(
        paymentsApi.resendPaymentLink(payment._id, {
          ...data,
          smsConsent: data.channel === "sms" && smsConsent ? true : undefined,
        }),
        {
          success: t("common.toasts.saved"),
          error: t("common.toasts.error"),
        },
      );

      setSentPaymentId(payment._id);
      setOpen(false);
      onSuccess?.(result.payment);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onDialogOpenChange}>
      <DialogTrigger asChild>
        {typeof children === "function" ? children(sendLabel) : children}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{sendLabel}</DialogTitle>
          <DialogDescription>
            {t(
              wasSent
                ? "payment.card.resendLinkDescription"
                : "payment.card.sendLinkDescription",
            )}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-2"
          >
            <FormField
              control={form.control}
              name="channel"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("payment.card.sendVia")}</FormLabel>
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
                        <SelectItem
                          value="email"
                          disabled={emailDestinations.length === 0}
                        >
                          {t("payment.addUpdatePayment.form.channel.email")}
                        </SelectItem>
                        <SelectItem
                          value="sms"
                          disabled={phoneDestinations.length === 0}
                        >
                          {t("payment.addUpdatePayment.form.channel.sms")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="to"
              render={({ field }) => (
                <FormItem>
                  <FormLabelWithRequiredIndicator required>
                    {t("payment.card.destination")}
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
                            <SelectItem value={destination} key={destination}>
                              {destination}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        {...field}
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
            {channel === "sms" ? (
              <SmsConsentAttest
                id="resend-payment-link-sms-consent"
                phone={smsTo}
                status={smsConsentStatus}
                checked={smsConsent}
                disabled={loading}
                onCheckedChange={setSmsConsent}
              />
            ) : null}
          </form>
        </Form>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onDialogOpenChange(false)}>
            {t("common.buttons.close")}
          </Button>
          <Button
            variant="primary"
            disabled={!canSubmit}
            onClick={form.handleSubmit(onSubmit)}
          >
            {loading ? <Spinner /> : null}
            {t("payment.card.sendLink")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
