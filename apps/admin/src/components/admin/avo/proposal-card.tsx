"use client";

import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import React from "react";
import { SendCommunicationPreviewDialog } from "./send-communication-preview-dialog";
import type { AvoProposalOutcome } from "./types";

function isSendCommunicationProposal(proposal: AvoProposal) {
  return (
    proposal.kind === "generic" &&
    proposal.payload?.action === "sendCommunication"
  );
}

export function AvoProposalCard(props: {
  proposal: AvoProposal;
  onApply: () => void;
  onDiscard: () => void;
  onContinue?: () => void;
  applying?: boolean;
  outcome?: AvoProposalOutcome | "pending";
  className?: string;
}) {
  const t = useI18n("admin");
  const outcome = props.outcome ?? "pending";
  const isPending = outcome === "pending";
  const canPreview = isSendCommunicationProposal(props.proposal);
  const [previewOpen, setPreviewOpen] = React.useState(false);

  return (
    <div
      className={cn(
        "border-border/70 bg-muted/30 rounded-xl border px-3 py-2.5 text-[12px]",
        !isPending && "opacity-80",
        props.className,
      )}
    >
      <div className="font-medium text-foreground">{props.proposal.title}</div>
      {props.proposal.summary ? (
        <p className="text-muted-foreground mt-1 leading-relaxed">
          {props.proposal.summary}
        </p>
      ) : null}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {outcome === "applied" ? (
          <span className="text-muted-foreground text-[11px]">
            {t("avo.applied")}
          </span>
        ) : outcome === "dismissed" ? (
          <span className="text-muted-foreground text-[11px]">
            {t("avo.dismissed")}
          </span>
        ) : outcome === "ignored" ? (
          <span className="text-muted-foreground text-[11px]">
            {t("avo.ignored")}
          </span>
        ) : (
          <>
            <Button
              type="button"
              size="sm"
              className="h-7 rounded-full px-3 text-[11px]"
              disabled={props.applying}
              onClick={props.onApply}
            >
              {t("avo.apply")}
            </Button>
            {props.onContinue ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 rounded-full px-3 text-[11px]"
                disabled={props.applying}
                onClick={props.onContinue}
              >
                {t("avo.continueWithoutApplying")}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 rounded-full px-3 text-[11px]"
              disabled={props.applying}
              onClick={props.onDiscard}
            >
              {t("avo.discard")}
            </Button>
            {canPreview ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 rounded-full px-3 text-[11px]"
                disabled={props.applying}
                onClick={() => setPreviewOpen(true)}
              >
                {t("avo.preview")}
              </Button>
            ) : null}
          </>
        )}
      </div>
      {canPreview ? (
        <SendCommunicationPreviewDialog
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          payload={props.proposal.payload}
        />
      ) : null}
    </div>
  );
}
