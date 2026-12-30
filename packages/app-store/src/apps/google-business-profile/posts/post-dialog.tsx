"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { AssetPreview } from "@hacado/ui-admin/asset-preview";
import { AssetSelectorInput } from "@hacado/ui-admin/asset-selector-input";
import { PageSelectorInput } from "@hacado/ui-admin/page-selector-input";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
} from "@hacado/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toastPromise } from "@hacado/ui/sonner";
import { Textarea } from "@hacado/ui/textarea";
import {
  TextareaGroup,
  TextareaGroupFooter,
  textareaGroupControlClassName,
} from "@hacado/ui/textarea-group";
import React from "react";
import { GoogleBusinessProfilePostAiChrome } from "../ai/chrome";
import type { GbpPostAiDraftContext } from "../ai/post-schema";
import {
  GBP_POST_CTA_ACTIONS,
  GBP_POST_SUMMARY_MAX,
  type GbpPost,
  type GbpPostCtaAction,
  type GbpPostTopic,
} from "../models";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

const EMPTY_DRAFT: GbpPostAiDraftContext = {
  summary: "",
  topicType: "STANDARD",
  ctaActionType: "BOOK",
  ctaUrl: "",
  assetPath: "",
  eventTitle: "",
  eventStartDate: "",
  eventEndDate: "",
};

function ctaLabel(
  t: (key: `form.posts.cta.${GbpPostCtaAction}`) => string,
  action: GbpPostCtaAction,
) {
  return t(`form.posts.cta.${action}`);
}

function buildCallToAction(draft: GbpPostAiDraftContext) {
  const actionType = draft.ctaActionType ?? "BOOK";

  if (actionType === "CALL") {
    return { actionType };
  }

  const url = draft.ctaUrl?.trim();
  if (!url) {
    return undefined;
  }

  return { actionType, url };
}

export function GoogleBusinessProfilePostDialog({
  appId,
  open,
  post,
  draftSeed,
  confirmLabel,
  onOpenChange,
  onSaved,
}: {
  appId: string;
  open: boolean;
  post?: GbpPost;
  draftSeed?: Partial<GbpPostAiDraftContext>;
  confirmLabel?: string;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void> | void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const [draft, setDraft] = React.useState<GbpPostAiDraftContext>(EMPTY_DRAFT);
  const [clearMedia, setClearMedia] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const ctaActionType = draft.ctaActionType ?? "BOOK";
  const summary = draft.summary ?? "";
  const previewSrc =
    draft.assetPath || (clearMedia ? "" : post?.mediaUrl) || "";

  React.useEffect(() => {
    if (!open) return;

    setClearMedia(false);
    setDraft({
      summary: post?.summary ?? draftSeed?.summary ?? "",
      topicType:
        (post?.topicType as GbpPostTopic) || draftSeed?.topicType || "STANDARD",
      ctaActionType:
        post?.callToAction?.actionType ?? draftSeed?.ctaActionType ?? "BOOK",
      ctaUrl: post?.callToAction?.url ?? draftSeed?.ctaUrl ?? "",
      assetPath: draftSeed?.assetPath ?? "",
      eventTitle: post?.eventTitle ?? draftSeed?.eventTitle ?? "",
      eventStartDate: draftSeed?.eventStartDate ?? "",
      eventEndDate: draftSeed?.eventEndDate ?? "",
    });
  }, [draftSeed, open, post]);

  const save = async () => {
    if (!summary.trim() || summary.length > GBP_POST_SUMMARY_MAX) return;

    setBusy(true);
    try {
      const callToAction = buildCallToAction(draft);

      if (post?.name) {
        await toastPromise(
          appsApi.callAdminApp(appId, "posts", {
            method: "PUT",
            data: {
              name: post.name,
              summary: summary.trim(),
              callToAction,
              assetPath: draft.assetPath || undefined,
              clearMedia: clearMedia && !draft.assetPath ? true : undefined,
            },
          }),
          {
            success: t("toast.changes_saved"),
            error: t("toast.request_error"),
          },
        );
      } else {
        await toastPromise(
          appsApi.callAdminApp(appId, "posts", {
            method: "POST",
            data: {
              summary: summary.trim(),
              topicType: draft.topicType ?? "STANDARD",
              assetPath: draft.assetPath || undefined,
              callToAction,
              eventTitle: draft.eventTitle || undefined,
              eventStartDate: draft.eventStartDate || undefined,
              eventEndDate: draft.eventEndDate || undefined,
            },
          }),
          {
            success: t("toast.changes_saved"),
            error: t("toast.request_error"),
          },
        );
      }

      onOpenChange(false);
      await onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-avo-dock=""
        className="flex max-h-[100dvh] w-full flex-col overflow-hidden sm:max-w-3xl data-[avo-docked=side]:sm:max-w-[86rem]"
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>
            {post ? t("form.posts.edit") : t("form.posts.create")}
          </DialogTitle>
        </DialogHeader>
        <div className="-mx-2 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-2 py-2">
          <Label>{t("form.posts.summary")}</Label>
          <TextareaGroup>
            {open ? (
              <GoogleBusinessProfilePostAiChrome
                appId={appId}
                postName={post?.name}
                draft={draft}
                disabled={busy}
                onApply={(next) =>
                  setDraft({
                    ...next,
                    summary: next.summary?.slice(0, GBP_POST_SUMMARY_MAX),
                  })
                }
              />
            ) : null}
            <Textarea
              value={summary}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  summary: event.target.value,
                }))
              }
              placeholder={t("form.posts.summary")}
              disabled={busy}
              rows={8}
              maxLength={GBP_POST_SUMMARY_MAX}
              className={cn(textareaGroupControlClassName, "min-h-40")}
            />
            <TextareaGroupFooter>
              <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                {t("form.posts.characterCount", {
                  count: summary.length,
                  max: GBP_POST_SUMMARY_MAX,
                })}
              </span>
            </TextareaGroupFooter>
          </TextareaGroup>
          {!post ? (
            <>
              <Select
                value={draft.topicType ?? "STANDARD"}
                onValueChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    topicType: value as GbpPostTopic,
                  }))
                }
                disabled={busy}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STANDARD">
                    {t("form.posts.topics.STANDARD")}
                  </SelectItem>
                  <SelectItem value="EVENT">
                    {t("form.posts.topics.EVENT")}
                  </SelectItem>
                  <SelectItem value="OFFER">
                    {t("form.posts.topics.OFFER")}
                  </SelectItem>
                </SelectContent>
              </Select>
              {draft.topicType === "EVENT" ? (
                <div className="flex flex-col gap-2">
                  <Input
                    value={draft.eventTitle ?? ""}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        eventTitle: event.target.value,
                      }))
                    }
                    placeholder={t("form.posts.eventTitle")}
                    disabled={busy}
                  />
                  <Input
                    type="date"
                    value={draft.eventStartDate ?? ""}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        eventStartDate: event.target.value,
                      }))
                    }
                    disabled={busy}
                  />
                  <Input
                    type="date"
                    value={draft.eventEndDate ?? ""}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        eventEndDate: event.target.value,
                      }))
                    }
                    disabled={busy}
                  />
                </div>
              ) : null}
            </>
          ) : null}
          <div className="flex flex-col gap-3">
            <Label>{t("form.posts.photo")}</Label>
            <AssetSelectorInput
              value={draft.assetPath ?? ""}
              onChange={(value) => {
                setClearMedia(false);
                setDraft((current) => ({ ...current, assetPath: value }));
              }}
              accept="image/*"
              placeholder={t("form.photos.pick")}
              disabled={busy}
              onlyAssets
            />
            {previewSrc ? (
              <AssetPreview size="md" src={previewSrc} mimeType="image/jpeg" />
            ) : null}
            {previewSrc ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                disabled={busy}
                onClick={() => {
                  if (draft.assetPath) {
                    setDraft((current) => ({ ...current, assetPath: "" }));
                    return;
                  }

                  setClearMedia(true);
                }}
              >
                {t("form.posts.removePhoto")}
              </Button>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label>{t("form.posts.ctaType")}</Label>
            <Select
              value={ctaActionType}
              onValueChange={(value) =>
                setDraft((current) => ({
                  ...current,
                  ctaActionType: value as GbpPostCtaAction,
                }))
              }
              disabled={busy}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GBP_POST_CTA_ACTIONS.map((action) => (
                  <SelectItem key={action} value={action}>
                    {ctaLabel(t, action)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {ctaActionType !== "CALL" ? (
            <PageSelectorInput
              value={draft.ctaUrl ?? ""}
              onChange={(value) =>
                setDraft((current) => ({ ...current, ctaUrl: value }))
              }
              placeholder={t("form.posts.ctaUrl")}
              disabled={busy}
              fullUrl
              className="w-full"
            />
          ) : null}
        </div>
        <DialogFooter className="shrink-0">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            {t("form.cancel")}
          </Button>
          <Button
            type="button"
            disabled={
              busy || !summary.trim() || summary.length > GBP_POST_SUMMARY_MAX
            }
            onClick={() => void save()}
          >
            {confirmLabel ??
              (post ? t("form.posts.update") : t("form.posts.create"))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
