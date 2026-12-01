"use client";

import { communicationsApi } from "@hacado/api-sdk/admin/communications";
import { useI18n } from "@hacado/i18n/client";
import { EmailClientPreview } from "@hacado/ui-admin/email-example";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
} from "@hacado/ui/responsive-dialog";
import { Skeleton } from "@hacado/ui/skeleton";
import React from "react";

type PreviewState =
  | {
      status: "ready";
      subject: string;
      html: string;
      args: Record<string, unknown>;
    }
  | { status: "failed" }
  | { status: "loading" }
  | { status: "idle" };

export function SendCommunicationPreviewDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payload: Record<string, unknown>;
}) {
  const t = useI18n("admin");
  const [preview, setPreview] = React.useState<PreviewState>({
    status: "idle",
  });

  React.useEffect(() => {
    if (!props.open) {
      setPreview({ status: "idle" });
      return;
    }

    let active = true;

    async function render() {
      setPreview({ status: "loading" });

      try {
        const { action: _action, ...request } = props.payload;
        const rendered =
          await communicationsApi.previewCustomerMessage(request);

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
  }, [props.open, props.payload]);

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-3xl gap-3 p-4 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("avo.previewTitle")}</DialogTitle>
        </DialogHeader>
        {preview.status === "ready" ? (
          <EmailClientPreview
            subject={preview.subject}
            html={preview.html}
            args={preview.args}
          />
        ) : preview.status === "failed" ? (
          <p className="text-sm text-destructive">{t("avo.previewFailed")}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              {t("avo.previewLoading")}
            </p>
            <Skeleton className="h-[min(70vh,640px)] w-full" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
