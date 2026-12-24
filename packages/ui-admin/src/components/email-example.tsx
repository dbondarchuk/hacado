"use client";

import { templatesApi } from "@hacado/api-sdk/admin/templates";
import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import {
  FormControl,
  FormDescription,
  FormItem,
  FormLabel,
} from "@hacado/ui/form";
import { Link } from "@hacado/ui/link";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { Skeleton } from "@hacado/ui/skeleton";
import { Mail } from "lucide-react";
import React from "react";
import { smsPreviewLanguage, useSmsPreviewArgs } from "./sms-example";
import { TemplateSelector } from "./template-selector";

export type EmailPreviewDocument = {
  type?: "email";
  name?: string;
  subject: string;
  value: unknown;
};

export { smsPreviewLanguage, useSmsPreviewArgs as useEmailPreviewArgs };

export function CustomEmailTemplateSelect({
  value,
  onChange,
  disabled,
  loading,
  className,
  allowClear = true,
  showDescription = true,
}: {
  value?: string;
  onChange: (value?: string) => void;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  allowClear?: boolean;
  showDescription?: boolean;
}) {
  const t = useI18n("admin");

  return (
    <FormItem className={className}>
      <FormLabel>{t("settings.emailMessaging.customTemplate.label")}</FormLabel>
      <FormControl>
        {loading ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <TemplateSelector
            type="email"
            allowClear={allowClear}
            disabled={disabled}
            value={value}
            onItemSelect={onChange}
          />
        )}
      </FormControl>
      {showDescription && (
        <FormDescription>
          {t("settings.emailMessaging.customTemplate.tooltip")}
        </FormDescription>
      )}
    </FormItem>
  );
}

function previewParticipant(
  args: Record<string, unknown> | undefined,
  role: "from" | "to",
): string {
  if (!args) return "—";

  if (role === "from") {
    const config = args.config as { name?: string; email?: string } | undefined;
    const name = config?.name?.trim();
    const email = config?.email?.trim();

    if (name && email) return `${name} <${email}>`;
    if (name) return name;
    if (email) return email;

    return "—";
  }

  const fields = args.fields as { name?: string; email?: string } | undefined;
  const customer = args.customer as
    | { name?: string; email?: string }
    | undefined;

  const name = fields?.name?.trim() || customer?.name?.trim();
  const email = fields?.email?.trim() || customer?.email?.trim();

  if (name && email) return `${name} <${email}>`;
  if (email) return email;
  if (name) return name;

  return "—";
}

export function EmailClientPreview({
  subject,
  html,
  args,
}: {
  subject: string;
  html: string;
  args?: Record<string, unknown>;
}) {
  const t = useI18n("admin");

  return (
    <div className="flex flex-col overflow-hidden rounded-md border border-border bg-background">
      <div className="flex flex-col gap-2 border-b border-border bg-muted/40 px-4 py-3 text-sm">
        <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-2 gap-y-1">
          <span className="text-muted-foreground">
            {t("settings.emailMessaging.customTemplate.previewFrom")}
          </span>
          <span className="truncate font-medium">
            {previewParticipant(args, "from")}
          </span>
          <span className="text-muted-foreground">
            {t("settings.emailMessaging.customTemplate.previewTo")}
          </span>
          <span className="truncate font-medium">
            {previewParticipant(args, "to")}
          </span>
          <span className="text-muted-foreground">
            {t("settings.emailMessaging.customTemplate.previewSubject")}
          </span>
          <span className="truncate font-medium">{subject}</span>
        </div>
      </div>
      <iframe
        title={subject}
        sandbox=""
        srcDoc={html}
        className="h-[min(70vh,640px)] w-full bg-white"
      />
    </div>
  );
}

export function EmailMessagePreview({
  templateId,
  builtinId,
  className,
}: {
  templateId?: string;
  builtinId?: string;
  className?: string;
}) {
  const t = useI18n("admin");
  const [open, setOpen] = React.useState(false);
  const [preview, setPreview] = React.useState<
    | {
        status: "ready";
        subject: string;
        html: string;
        args: Record<string, unknown>;
      }
    | { status: "failed" }
    | { status: "loading" }
    | { status: "idle" }
  >({ status: "idle" });

  const resolvedTemplateId = templateId?.trim() || undefined;
  const resolvedBuiltinId = builtinId?.trim() || undefined;

  React.useEffect(() => {
    if (!open) return;

    let active = true;

    async function render() {
      if (!resolvedTemplateId && !resolvedBuiltinId) {
        setPreview({ status: "failed" });
        return;
      }

      setPreview({ status: "loading" });

      try {
        const rendered = await templatesApi.renderEmailTemplatePreview({
          ...(resolvedTemplateId
            ? { templateId: resolvedTemplateId }
            : { builtinId: resolvedBuiltinId }),
        });

        if (active) {
          setPreview({
            status: "ready",
            subject: rendered.subject,
            html: rendered.html,
            args: rendered.args,
          });
        }
      } catch {
        if (active) setPreview({ status: "failed" });
      }
    }

    void render();

    return () => {
      active = false;
    };
  }, [open, resolvedBuiltinId, resolvedTemplateId]);

  if (!resolvedTemplateId && !resolvedBuiltinId) {
    return null;
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="w-fit">
            <Mail className="size-4" />
            {t("settings.emailMessaging.customTemplate.previewButton")}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-3xl gap-3 p-4 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {t("settings.emailMessaging.customTemplate.previewTitle")}
            </DialogTitle>
          </DialogHeader>
          {preview.status === "ready" ? (
            <EmailClientPreview
              subject={preview.subject}
              html={preview.html}
              args={preview.args}
            />
          ) : preview.status === "failed" ? (
            <p className="text-sm text-destructive">
              {resolvedTemplateId
                ? t.rich(
                    "settings.emailMessaging.customTemplate.renderFailed",
                    {
                      link: (chunks: React.ReactNode) => (
                        <Link
                          href={`/dashboard/templates/${resolvedTemplateId}`}
                          variant="underline"
                          className="text-destructive hover:text-destructive"
                        >
                          {chunks}
                        </Link>
                      ),
                    },
                  )
                : t("settings.emailMessaging.customTemplate.previewFailed")}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">
                {t("settings.emailMessaging.customTemplate.previewLoading")}
              </p>
              <Skeleton className="h-[min(70vh,640px)] w-full" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
