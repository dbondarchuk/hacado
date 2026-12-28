"use client";

import { appsApi } from "@hacado/api-sdk/client/apps";
import { customerAuthApi } from "@hacado/api-sdk/client/customer-auth";
import { useI18n } from "@hacado/i18n/client";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { CustomerOtpForm } from "@hacado/ui/customer-otp-form";
import { Form, FormField } from "@hacado/ui/form";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Resolver, useForm } from "react-hook-form";
import * as z from "zod";
import { FormModel } from "../../models";
import { FormsFieldType } from "../../models/fields";
import { getFormResponseSchema } from "../../models/utils";
import {
  FormsPublicKeys as PublicKeys,
  FormsPublicNamespace as PublicNamespace,
  formsPublicNamespace as publicNamespace,
} from "../../translations/types";
import { FormNotFoundWarning } from "./form-not-found";
import { getPublicFieldComponent } from "./public-form-fields";
import { FormBlockReaderProps } from "./schema";

type FormBlockComponentProps = {
  form: FormModel | null;
  appId: string;
  style: FormBlockReaderProps["style"];
  blockBase?: { className?: string; id?: string };
  args?: unknown;
  isEditor?: boolean;
};

type CustomerVerification = "unknown" | "required" | "verified";

function defaultAnswerValue(
  f: FormModel["fields"][number],
): string | boolean | string[] | File | null | undefined {
  if (f.type === "checkbox") return false;
  if (f.type === "multiSelect") return [];
  if ((f.type === "select" || f.type === "radio") && f.required) {
    return (
      (f.data as { options?: { option: string }[] })?.options?.[0]?.option ?? ""
    );
  }

  return undefined;
}

export const FormBlockComponent = ({
  form,
  appId,
  style,
  blockBase,
  isEditor,
}: FormBlockComponentProps) => {
  const t = useI18n<PublicNamespace, PublicKeys>(publicNamespace);
  const websiteRef = useRef<HTMLInputElement>(null);
  const [submitStatus, setSubmitStatus] = useState<
    "idle" | "success" | "error"
  >("idle");

  const requireCustomerId = !!form?.requireCustomerId;
  const [customerVerification, setCustomerVerification] =
    useState<CustomerVerification>("unknown");

  useEffect(() => {
    if (!requireCustomerId || isEditor) return;

    let active = true;
    customerAuthApi
      .checkSession()
      .then(() => {
        if (active) setCustomerVerification("verified");
      })
      .catch(() => {
        if (active) setCustomerVerification("required");
      });

    return () => {
      active = false;
    };
  }, [requireCustomerId, isEditor]);

  const isLocked =
    requireCustomerId && !isEditor && customerVerification !== "verified";

  const formSchema = useMemo(
    () =>
      form
        ? z.object({
            answers: getFormResponseSchema(form.fields, false),
          })
        : null,
    [form],
  );

  type FormValues = z.infer<NonNullable<typeof formSchema>>;

  const defaultValues = useMemo<FormValues>(
    () =>
      form
        ? {
            answers: form.fields.reduce(
              (acc, f) => {
                acc[f.name] = defaultAnswerValue(f);
                return acc;
              },
              {} as Record<string, unknown>,
            ),
          }
        : { answers: {} },
    [form],
  );

  const formHook = useForm<FormValues>({
    defaultValues,
    resolver: formSchema
      ? (zodResolver(formSchema) as Resolver<FormValues>)
      : undefined,
    mode: "all",
    reValidateMode: "onChange",
  });

  const onSubmit = async (values: FormValues) => {
    if (!form || !appId || isEditor) return;

    setSubmitStatus("idle");

    const formData = new FormData();
    formData.append("formId", form._id);
    formData.append("_website", websiteRef.current?.value ?? "");
    if (typeof window !== "undefined" && window.location?.href) {
      formData.append("_url", window.location.href);
    }

    const data: Record<string, unknown> = {};
    for (const field of form.fields) {
      const value = values.answers[field.name];
      if (value === undefined || value === null) continue;

      if (field.type === "file" && value instanceof File) {
        formData.append(`file_${field.name}`, value);
      }

      data[field.name] = value;
    }

    formData.append("json", JSON.stringify(data));

    try {
      const res = await appsApi.callAppApi<{
        success: boolean;
        error?: string;
        message?: string;
        code?: string;
      }>({
        appId,
        path: "forms",
        method: "POST",
        body: formData,
        parse: "json",
      });

      if (!res.success) {
        if (res.code === "customer_verification_required") {
          setCustomerVerification("required");
        }

        const message =
          (res?.error as string) ||
          (res?.message as string) ||
          t("block.formSubmit.error");

        toast.error(message);
        setSubmitStatus("error");
        return;
      }

      formHook.reset(defaultValues);
      setSubmitStatus("success");
    } catch {
      toast.error(t("block.formSubmit.error"));
      setSubmitStatus("error");
    }
  };

  const className = generateClassName();

  if (!form) {
    return (
      <>
        <BlockStyle
          name={className}
          styleDefinitions={styles}
          styles={style ?? {}}
        />
        <div className={cn(className, blockBase?.className)} id={blockBase?.id}>
          <FormNotFoundWarning />
        </div>
      </>
    );
  }

  if (isLocked) {
    return (
      <>
        <BlockStyle
          name={className}
          styleDefinitions={styles}
          styles={style ?? {}}
        />
        <div
          className={cn(
            "forms-form-wrapper forms-customer-otp",
            className,
            blockBase?.className,
          )}
          id={blockBase?.id}
        >
          {customerVerification === "unknown" ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Spinner className="w-4 h-4" />
              <span className="sr-only">{t("block.customerOtp.checking")}</span>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <h3 className="forms-customer-otp-title text-lg font-semibold text-center">
                {t("block.customerOtp.title")}
              </h3>
              <CustomerOtpForm
                getAuthOptions={() => customerAuthApi.getAuthOptions()}
                requestOtp={({ channel, email, phone }) =>
                  customerAuthApi.requestOtp(
                    channel === "phone" ? { phone } : { email },
                  )
                }
                verifyOtp={({ channel, email, phone, otp }) =>
                  customerAuthApi.verifyOtp(
                    channel === "phone" ? { phone, otp } : { email, otp },
                  )
                }
                onVerified={() => setCustomerVerification("verified")}
                labels={{
                  descriptionEmailOnly: t(
                    "block.customerOtp.descriptionEmailOnly",
                  ),
                  descriptionPhoneOnly: t(
                    "block.customerOtp.descriptionPhoneOnly",
                  ),
                  descriptionEmailOrPhone: t(
                    "block.customerOtp.descriptionEmailOrPhone",
                  ),
                  email: t("block.customerOtp.email"),
                  phone: t("block.customerOtp.phone"),
                  emailPlaceholder: t("block.customerOtp.emailPlaceholder"),
                  phonePlaceholder: t("block.customerOtp.phonePlaceholder"),
                  emailInvalid: t("block.customerOtp.emailInvalid"),
                  phoneInvalid: t("block.customerOtp.phoneInvalid"),
                  request: t("block.customerOtp.request"),
                  requestBlocked: (values) =>
                    t("block.customerOtp.requestBlocked", values),
                  hint: t("block.customerOtp.hint"),
                  verify: t("block.customerOtp.verify"),
                  sent: t("block.customerOtp.sent"),
                  invalid: t("block.customerOtp.invalid"),
                  requestError: t("block.customerOtp.requestError"),
                  verifyError: t("block.customerOtp.verifyError"),
                }}
              />
            </div>
          )}
        </div>
      </>
    );
  }

  if (submitStatus === "success" && !isEditor) {
    return (
      <>
        <BlockStyle
          name={className}
          styleDefinitions={styles}
          styles={style ?? {}}
        />
        <div
          className={cn(
            "forms-form-wrapper forms-form-success",
            className,
            blockBase?.className,
          )}
          id={blockBase?.id}
        >
          <div className="forms-form-success-screen flex flex-col items-center justify-center gap-4 py-8 text-center">
            <CheckCircle
              className="h-14 w-14 text-green-600 dark:text-green-500 shrink-0"
              aria-hidden
            />

            <div className="flex flex-col gap-2">
              <h3 className="forms-form-success-title text-lg font-semibold">
                {t("block.formSubmit.successScreen.title")}
              </h3>
              <p className="forms-form-success-description text-muted-foreground text-sm">
                {t("block.formSubmit.successScreen.description")}
              </p>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={style ?? {}}
      />

      <div
        className={cn("forms-form-wrapper", className, blockBase?.className)}
        id={blockBase?.id}
      >
        <Form {...formHook}>
          <form
            onSubmit={formHook.handleSubmit(onSubmit)}
            className="flex flex-col gap-4 forms-form"
          >
            <div hidden aria-hidden="true">
              <label>
                Website
                <input
                  ref={websiteRef}
                  name="_website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                />
              </label>
            </div>
            {form.fields.map((fieldDef) => {
              const FieldComponent = getPublicFieldComponent(
                fieldDef.type as FormsFieldType,
              );

              return (
                <FormField
                  key={fieldDef.name}
                  control={formHook.control}
                  name={`answers.${fieldDef.name}`}
                  render={({ field }) => (
                    <FieldComponent
                      field={field}
                      fieldDef={fieldDef as any}
                      disabled={formHook.formState.isSubmitting}
                    />
                  )}
                />
              );
            })}
            <Button
              type="submit"
              variant="primary"
              disabled={
                formHook.formState.isSubmitting ||
                !formHook.formState.isValid ||
                isEditor
              }
            >
              {formHook.formState.isSubmitting && (
                <Spinner className="w-4 h-4" />
              )}
              {formHook.formState.isSubmitting
                ? t("block.formSubmit.submitting")
                : t("block.formSubmit.submit")}
            </Button>
          </form>
        </Form>
      </div>
    </>
  );
};
