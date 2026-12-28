"use client";
import type {
  CoreInsightAsset,
  InsightEmailAction,
  InsightPreparation,
  InsightTarget,
} from "@hacado/types/avo-insights";
import { Button } from "@hacado/ui/button";
import type { ComponentType } from "react";
import { EmailMaterialActions } from "./email-material-actions";
import { InsightEmailPreview } from "./email-preview";
import { InsightPagePreview } from "./page-preview";

type PreviewProps = {
  preparation: InsightPreparation;
  previewVersion: string;
  label: (key: string) => string;
};

type ActionProps = {
  preparation: InsightPreparation;
  emailAction: InsightEmailAction;
  target?: InsightTarget;
  busy: boolean;
  allowActions: boolean;
  label: (key: string) => string;
  onEmailSent: () => void;
};

type MaterialView = {
  Preview?: ComponentType<PreviewProps>;
  Actions?: ComponentType<ActionProps>;
  save?: boolean;
  saveLabel?: string;
  templateTitle?: string;
};

function PagePreview({ preparation, label }: PreviewProps) {
  return (
    <InsightPagePreview
      document={preparation.result?.data?.content}
      preparationId={preparation._id}
      title={label("preview")}
    />
  );
}

function EmailPreview({ preparation, previewVersion }: PreviewProps) {
  return (
    <InsightEmailPreview
      preparationId={preparation._id}
      refreshKey={previewVersion}
    />
  );
}

function SocialPreview({ preparation }: PreviewProps) {
  return (
    <div className="whitespace-pre-wrap text-sm">
      {String(preparation.result?.data?.text ?? "")}
    </div>
  );
}

function SocialActions({ preparation, label }: ActionProps) {
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() =>
        void navigator.clipboard.writeText(
          String(preparation.result?.data?.text ?? ""),
        )
      }
    >
      {label("copy")}
    </Button>
  );
}

export const coreMaterialViews: Partial<
  Record<CoreInsightAsset, MaterialView>
> &
  Record<string, MaterialView | undefined> = {
  page: { Preview: PagePreview },
  banner: { Preview: PagePreview },
  email: {
    Preview: EmailPreview,
    Actions: EmailMaterialActions,
    saveLabel: "createTemplate",
    templateTitle: "assets.emailTemplate",
  },
  social: { Preview: SocialPreview, Actions: SocialActions, save: false },
};

export function CoreMaterialPreview(props: PreviewProps) {
  const Preview = coreMaterialViews[props.preparation.asset]?.Preview;
  return Preview ? <Preview {...props} /> : null;
}
