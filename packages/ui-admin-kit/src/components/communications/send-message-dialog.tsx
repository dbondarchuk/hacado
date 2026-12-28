"use client";

import { communicationsApi } from "@hacado/api-sdk/admin/communications";
import { templatesApi } from "@hacado/api-sdk/admin/templates";
import { EmailBuilder } from "@hacado/email-builder";
import { useI18n } from "@hacado/i18n/client";
import {
  SendCommunicationRequest,
  sendCommunicationRequestSchema,
  type EmailCommunicationDraft,
  type TemplateResourceDefinition,
} from "@hacado/types/communication";
import { ArgumentsAutocomplete } from "@hacado/ui-admin/arguments-autocomplete";
import { useAuth } from "@hacado/ui-admin/context";
import { useArguments } from "@hacado/ui-admin/hooks";
import { TemplateSelector } from "@hacado/ui-admin/template-selector";
import { AlertModal } from "@hacado/ui/alert-modal";
import { Button } from "@hacado/ui/button";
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
import { Label } from "@hacado/ui/label";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogClose as DialogClose,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogDescription as DialogDescription,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { meetsRequiredPermission } from "@hacado/utils/permissions";
import { canUseFeature } from "@hacado/utils/subscription";
import {
  hasUnavailableRequiredTemplateResource,
  requiresTemplateVariable,
  templateResourceDefinitions,
  usesTemplateResource,
} from "@hacado/utils/template-resources";
import { zodResolver } from "@hookform/resolvers/zod";
import { LayoutTemplate, Send } from "lucide-react";
import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { TextMessageBuilder } from "../templates/text-message-builder";
import { useCommunicationBuilderAI } from "./builder-ai-context";
import { TemplateResourceSelector } from "./template-resource-selectors";

export type SendCommunicationDialogProps = {
  children?: React.ReactNode;
  initialMessage?: EmailCommunicationDraft;
  additionalArguments?: Record<string, unknown>;
  /** Optional server-backed workflow for reviewing and sending a supplied draft. */
  onSend?: (message: SendCommunicationRequest) => Promise<unknown>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSuccess?: () => void;
} & (
  | {
      customerId: string;
    }
  | {
      appointmentId: string;
    }
);

export const SendCommunicationDialog: React.FC<
  SendCommunicationDialogProps
> = ({
  children,
  onSuccess,
  open,
  onOpenChange,
  initialMessage,
  additionalArguments,
  onSend,
  ...rest
}) => {
  const t = useI18n("admin");
  const tAll = useI18n();
  const { user } = useAuth();
  const [resourceArgs, setResourceArgs] = React.useState<
    Record<string, Record<string, unknown>>
  >({});

  const [appResources, setAppResources] = React.useState<
    TemplateResourceDefinition[]
  >([]);

  const [resourceStatus, setResourceStatus] = React.useState<
    "loading" | "ready" | "error"
  >("loading");

  const [resourceRetry, setResourceRetry] = React.useState(0);

  const builderAI = useCommunicationBuilderAI();
  const [isOpen, setIsOpen] = React.useState(open ?? false);
  const [loading, setLoading] = React.useState(false);

  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = React.useState(false);
  const [isTemplateLoading, setIsTemplateLoading] = React.useState(false);
  const [templateId, setTemplateId] = React.useState<string>();
  const [contentKey, setContentKey] = React.useState<string>();

  const [isCloseAlertModalOpen, setIsCloseAlertModalOpen] =
    React.useState(false);

  const onOpenChangeTemplateDialog = React.useCallback(
    (open: boolean) => {
      setIsTemplateDialogOpen(open);
      setTemplateId(undefined);
      setIsTemplateLoading(false);
    },
    [setIsTemplateDialogOpen, setIsTemplateLoading, setTemplateId],
  );

  useEffect(() => {
    if (open === undefined || open === isOpen) return;

    setIsOpen(open);
  }, [open]);

  const baseArgs = useArguments(rest);
  const args = React.useMemo(
    () => ({
      ...baseArgs,
      ...additionalArguments,
      ...Object.assign({}, ...Object.values(resourceArgs)),
    }),
    [baseArgs, additionalArguments, resourceArgs],
  );

  const customerId = "customerId" in rest ? rest.customerId : undefined;
  const appointmentId =
    "appointmentId" in rest ? rest.appointmentId : undefined;

  const resourceTarget = React.useMemo(
    () =>
      customerId !== undefined
        ? { customerId }
        : { appointmentId: appointmentId! },
    [customerId, appointmentId],
  );

  const resourceDefinitions = [...templateResourceDefinitions, ...appResources];

  useEffect(() => {
    if (!isOpen || onSend) return;

    let active = true;
    setResourceStatus("loading");
    setAppResources([]);
    const target =
      customerId !== undefined
        ? { customerId }
        : { appointmentId: appointmentId! };

    void communicationsApi
      .getCommunicationResourceDefinitions(target)
      .then((result) => {
        if (!active) return;

        setAppResources(result.definitions);
        setResourceStatus("ready");
      })
      .catch(() => {
        if (active) setResourceStatus("error");
      });

    return () => {
      active = false;
    };
  }, [isOpen, onSend, customerId, appointmentId, resourceRetry]);

  const initialValues = React.useMemo(
    () =>
      ({
        ...(customerId !== undefined ? { customerId } : { appointmentId }),
        content: null,
        channel: "email",
        ...(initialMessage ? structuredClone(initialMessage) : {}),
      }) as SendCommunicationRequest,
    [customerId, appointmentId, initialMessage],
  );

  const form = useForm<SendCommunicationRequest>({
    resolver: zodResolver(sendCommunicationRequestSchema),
    mode: "all",
    defaultValues: initialValues,
  });

  const wasOpen = React.useRef(false);
  const sending = React.useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpen.current) {
      form.reset(structuredClone(initialValues));
      setResourceArgs({});
      setContentKey(Date.now().toString());
    }

    wasOpen.current = isOpen;
  }, [isOpen, initialValues, form]);

  const { setError, trigger } = form;
  const onEmailBuilderValidChange = React.useCallback(
    (isValid: boolean) =>
      isValid
        ? trigger()
        : setError("content", {
            message: t("communications.contentNotValid"),
          }),
    [setError, trigger, t],
  );

  const close = () => {
    setIsCloseAlertModalOpen(false);
    setIsOpen(false);
    onOpenChange?.(false);
    form.reset();
    setContentKey(new Date().getTime().toString());
  };

  const onDialogOpenChange = (open: boolean) => {
    if (!open) {
      setIsCloseAlertModalOpen(true);
    } else {
      setIsOpen(true);
      onOpenChange?.(true);
    }
  };

  const onSubmit = async (data: SendCommunicationRequest) => {
    if (sending.current) return;

    if (!onSend && resourceStatus !== "ready") {
      toast.error(t("communications.requestError"));
      return;
    }

    if (
      !onSend &&
      data.channel === "email" &&
      hasUnavailableRequiredTemplateResource(
        [data.subject, data.content],
        resourceDefinitions,
      )
    ) {
      toast.error(t("communications.paymentResourceUnavailable"));
      return;
    }

    const missingResource =
      !onSend && data.channel === "email"
        ? resourceDefinitions.find((definition) =>
            definition.roots.some(
              (root) =>
                requiresTemplateVariable(
                  [data.subject, data.content],
                  root,
                  definition.guardRoot ?? root,
                ) &&
                !resourceDefinitions.some(
                  (other) =>
                    other.roots.includes(root) &&
                    data.resourceBindings?.some(
                      (binding) =>
                        binding.provider === other.provider &&
                        binding.asset === other.asset,
                    ),
                ),
            ),
          )
        : undefined;

    if (missingResource) {
      toast.error(
        missingResource.provider.startsWith("app:")
          ? tAll(missingResource.label as never)
          : t(missingResource.label as never),
      );

      return;
    }

    sending.current = true;
    try {
      setLoading(true);

      const promise = onSend
        ? onSend(data)
        : communicationsApi.sendCustomerMessage(data);

      await toastPromise(promise, {
        success: t("communications.messageSent"),
        error: t("communications.requestError"),
      });

      close();
      onSuccess?.();
    } catch (error: any) {
      console.error(error);
    } finally {
      sending.current = false;
      setLoading(false);
    }
  };

  const onTemplateSelect = async () => {
    if (!templateId) return;

    try {
      setIsTemplateLoading(true);
      const template = await templatesApi.getTemplate(templateId);

      if (template.type !== channel) {
        throw new Error(t("communications.wrongTemplateType"));
      }

      form.setValue("content", template.value);
      if (template.type === "email") {
        form.setValue("subject", template.subject);
      }

      setIsTemplateDialogOpen(false);
      setContentKey(new Date().getTime().toString());
    } catch (error) {
      console.error("Failed to fetch items:", error);
      toast.error(t("communications.requestError"));
    } finally {
      setIsTemplateLoading(false);
    }
  };

  const channel = form.watch("channel");
  const subject = form.watch("subject");
  const content = form.watch("content");
  const resourceBindings = form.watch("resourceBindings") ?? [];
  const usedResources =
    channel === "email"
      ? resourceDefinitions.filter((definition) =>
          usesTemplateResource([subject, content], definition),
        )
      : [];

  const requiredResources = usedResources.filter((definition) =>
    definition.roots.some((root) =>
      requiresTemplateVariable(
        [subject, content],
        root,
        definition.guardRoot ?? root,
      ),
    ),
  );

  const unavailableResource =
    channel === "email" &&
    hasUnavailableRequiredTemplateResource(
      [subject, content],
      resourceDefinitions,
    );

  const EmailBuilderAI = builderAI.EmailBuilder;
  const TextMessageBuilderAI = builderAI.TextMessageBuilder;

  const onSubjectChange = React.useCallback(
    (nextSubject: string) => {
      form.setValue("subject", nextSubject, {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
    [form],
  );

  return (
    <Dialog open={isOpen} onOpenChange={onDialogOpenChange}>
      {!!children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent
        data-avo-dock=""
        className="flex h-[min(1000px,100dvh)] max-h-[100dvh] w-full flex-col gap-3 overflow-hidden p-4 sm:max-w-[min(96vw,1400px)] sm:p-6"
        closeClassName="top-3 right-3"
      >
        <AlertModal
          onConfirm={close}
          isOpen={isCloseAlertModalOpen}
          onClose={() => setIsCloseAlertModalOpen(false)}
          description={t("communications.closeDialogWarning")}
        />

        <DialogHeader className="shrink-0 space-y-0 pr-8">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-lg sm:text-xl">
                {t("communications.sendNewMessage")}
              </DialogTitle>
              <DialogDescription className="break-words text-sm">
                {t("communications.recipient")}:{" "}
                {args.customer ? (
                  <>
                    <span className="font-medium text-foreground">
                      {args.customer.name}
                    </span>{" "}
                    <span>
                      {channel === "email"
                        ? args.customer.email
                        : args.customer.phone}
                    </span>
                  </>
                ) : (
                  <Spinner className="inline-block size-3" />
                )}
              </DialogDescription>
            </div>

            <Dialog
              open={isTemplateDialogOpen}
              onOpenChange={onOpenChangeTemplateDialog}
            >
              <DialogTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                >
                  <LayoutTemplate className="size-4" />
                  <span className="sm:hidden">
                    {t("communications.template")}
                  </span>
                  <span className="hidden sm:inline">
                    {t("communications.selectTemplate")}
                  </span>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {t("communications.selectTemplate")}
                  </DialogTitle>
                  <DialogDescription>
                    {t("communications.selectExistingTemplate")}
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-2">
                  <Label>{t("communications.template")}</Label>
                  <TemplateSelector
                    type={channel}
                    value={templateId}
                    onItemSelect={setTemplateId}
                    className="w-full"
                  />
                  <p className="text-sm text-destructive">
                    <span className="font-bold">
                      {t("communications.attention")}!
                    </span>{" "}
                    {t("communications.templateReplaceWarning")}
                  </p>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="secondary">
                      {t("common.buttons.close")}
                    </Button>
                  </DialogClose>
                  <Button
                    variant="primary"
                    disabled={isTemplateLoading || !templateId}
                    onClick={onTemplateSelect}
                  >
                    {isTemplateLoading && <Spinner />}
                    {t("communications.select")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-1"
          >
            {!onSend && resourceStatus === "error" && (
              <div role="alert" className="text-sm text-destructive">
                {t("communications.requestError")}{" "}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setResourceRetry((value) => value + 1)}
                >
                  {t("avoInsights.retry")}
                </Button>
              </div>
            )}
            {!onSend && unavailableResource && (
              <p role="alert" className="text-sm text-destructive">
                {t("communications.paymentResourceUnavailable")}
              </p>
            )}
            {!onSend &&
              usedResources.map((definition) => {
                const allowed =
                  definition.permissions.every((permission) =>
                    meetsRequiredPermission(user, permission),
                  ) &&
                  (!definition.feature ||
                    canUseFeature(
                      user?.subscriptionPlanTier ?? null,
                      definition.feature,
                    ));

                const selected = resourceBindings.find(
                  (binding) =>
                    binding.provider === definition.provider &&
                    binding.asset === definition.asset,
                );

                return (
                  <div
                    key={`${definition.provider}:${definition.asset}`}
                    className="space-y-1"
                  >
                    <Label>
                      {definition.provider.startsWith("app:")
                        ? tAll(definition.label as never)
                        : t(definition.label as never)}
                    </Label>
                    {allowed ? (
                      <TemplateResourceSelector
                        definition={definition}
                        target={resourceTarget}
                        value={selected}
                        disabled={loading}
                        onChange={(binding, args) => {
                          const conflicts = binding
                            ? resourceDefinitions.filter((other) =>
                                other.roots.some((root) =>
                                  definition.roots.includes(root),
                                ),
                              )
                            : [definition];

                          const others = (
                            form.getValues("resourceBindings") ?? []
                          ).filter(
                            (item) =>
                              !conflicts.some(
                                (other) =>
                                  item.provider === other.provider &&
                                  item.asset === other.asset,
                              ),
                          );

                          form.setValue(
                            "resourceBindings",
                            binding ? [...others, binding] : others,
                          );

                          setResourceArgs((previous) => {
                            const next = { ...previous };
                            for (const other of conflicts) {
                              delete next[`${other.provider}:${other.asset}`];
                            }

                            next[`${definition.provider}:${definition.asset}`] =
                              args;

                            return next;
                          });
                        }}
                      />
                    ) : (
                      <p className="text-sm text-destructive">
                        {t("communications.requestError")}
                      </p>
                    )}
                    {allowed && definition.hint && (
                      <p className="text-xs text-muted-foreground">
                        {t(definition.hint as never)}
                      </p>
                    )}
                  </div>
                );
              })}
            {channel === "email" && (
              <FormField
                control={form.control}
                name="subject"
                render={({ field }) => (
                  <FormItem className="shrink-0 space-y-1.5">
                    <FormLabelWithRequiredIndicator required>
                      {t("communications.emailSubject")}
                    </FormLabelWithRequiredIndicator>
                    <FormControl>
                      <ArgumentsAutocomplete
                        args={args}
                        asInput
                        value={field.value}
                        onChange={(value) => field.onChange(value)}
                        disabled={loading}
                        placeholder={t("communications.subject")}
                      />
                    </FormControl>
                    <FormDescription className="hidden sm:block">
                      {t("communications.emailSubjectDescription")}{" "}
                      {t("communications.usesTemplatedValues")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-1">
                  {channel === "email" && (
                    <FormItem className="relative flex min-h-0 flex-1 flex-col overflow-hidden [&>div[style]]:!block [&>div[style]]:h-full">
                      <FormLabel className="sr-only">
                        {t("communications.content")}
                      </FormLabel>
                      <FormControl className="flex min-h-0 flex-1 flex-col overflow-hidden">
                        {EmailBuilderAI ? (
                          <EmailBuilderAI
                            args={args}
                            value={field.value as any}
                            onIsValidChange={onEmailBuilderValidChange}
                            onChange={(value) => {
                              field.onChange(value);
                            }}
                            subject={subject}
                            onSubjectChange={onSubjectChange}
                            contentKey={contentKey}
                          />
                        ) : (
                          <EmailBuilder
                            args={args}
                            value={field.value as any}
                            onIsValidChange={onEmailBuilderValidChange}
                            onChange={(value) => {
                              field.onChange(value);
                            }}
                            key={contentKey}
                          />
                        )}
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                  {channel === "text-message" &&
                    (TextMessageBuilderAI ? (
                      <TextMessageBuilderAI
                        args={args}
                        field={field}
                        contentKey={contentKey}
                      />
                    ) : (
                      <TextMessageBuilder args={args} field={field} />
                    ))}
                </div>
              )}
            />
          </form>
        </Form>

        <DialogFooter className="shrink-0">
          <DialogClose asChild>
            <Button variant="secondary" disabled={loading}>
              {t("common.buttons.close")}
            </Button>
          </DialogClose>
          <Button
            variant="primary"
            disabled={
              loading ||
              (!onSend && resourceStatus !== "ready") ||
              (!onSend && unavailableResource) ||
              (!onSend &&
                requiredResources.some((definition) =>
                  definition.roots.some(
                    (root) =>
                      requiresTemplateVariable(
                        [subject, content],
                        root,
                        definition.guardRoot ?? root,
                      ) &&
                      !resourceDefinitions.some(
                        (other) =>
                          other.roots.includes(root) &&
                          resourceBindings.some(
                            (binding) =>
                              binding.provider === other.provider &&
                              binding.asset === other.asset,
                          ),
                      ),
                  ),
                ))
            }
            onClick={form.handleSubmit(onSubmit)}
          >
            {loading ? <Spinner /> : <Send />} {t("communications.send")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
