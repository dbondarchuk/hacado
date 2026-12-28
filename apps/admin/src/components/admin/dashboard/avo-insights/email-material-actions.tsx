"use client";
import { avoInsights } from "@hacado/api-sdk/admin/avo-insights";
import type {
  InsightEmailAction,
  InsightEmailDraft,
  InsightPreparation,
  InsightTarget,
} from "@hacado/types/avo-insights";
import { SendCommunicationDialog } from "@hacado/ui-admin-kit/communications";
import { Button } from "@hacado/ui/button";
import { toast } from "@hacado/ui/sonner";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";

export function EmailMaterialActions({
  preparation: p,
  emailAction,
  target,
  busy,
  allowActions,
  label,
  onEmailSent,
}: {
  preparation: InsightPreparation;
  emailAction: InsightEmailAction;
  target?: InsightTarget;
  busy: boolean;
  allowActions: boolean;
  label: (key: string) => string;
  onEmailSent: () => void;
}) {
  const [emailDraft, setEmailDraft] = useState<InsightEmailDraft>();
  const [emailArguments, setEmailArguments] =
    useState<Record<string, unknown>>();

  const [openingEmail, setOpeningEmail] = useState(false);
  const customerEmail = emailAction === "customer-message";

  const openEmail = async () => {
    setOpeningEmail(true);
    try {
      const draft = await avoInsights.emailDraft(p._id);
      const needsPreview =
        !!Object.keys(draft.templateArguments ?? {}).length ||
        (target?.type === "customer" && !!target.giftCardId);

      const preview = needsPreview
        ? await avoInsights.previewEmail(p._id)
        : undefined;

      setEmailArguments({
        ...Object.fromEntries(
          Object.keys(draft.templateArguments ?? {}).map((key) => [
            key,
            preview?.args?.[key] ?? draft.templateArguments?.[key],
          ]),
        ),
        ...(preview?.args?.giftCard ? { giftCard: preview.args.giftCard } : {}),
      });

      setEmailDraft(draft);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : label("error"));
    } finally {
      setOpeningEmail(false);
    }
  };

  return (
    <>
      {customerEmail && (
        <Button
          size="sm"
          disabled={busy || !allowActions || openingEmail}
          onClick={() => void openEmail()}
        >
          {openingEmail && <LoaderCircle className="size-4 animate-spin" />}
          {label("editAndSend")}
        </Button>
      )}
      {emailDraft && (
        <SendCommunicationDialog
          {...emailDraft.target}
          initialMessage={emailDraft.message}
          additionalArguments={emailArguments}
          onSend={async (message) => {
            if (message.channel !== "email") {
              throw new Error("Only email is available for this insight");
            }

            return avoInsights.sendEmail(
              emailDraft.preparationId,
              emailDraft.revision,
              message,
              emailDraft.bindings ?? [],
            );
          }}
          open
          onOpenChange={(open) => {
            if (!open) setEmailDraft(undefined);
          }}
          onSuccess={onEmailSent}
        />
      )}
    </>
  );
}
