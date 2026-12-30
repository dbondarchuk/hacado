"use client";
import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { Spinner } from "@hacado/ui/spinner";
import Link from "next/link";
import { useState } from "react";
import type { AppInsightMaterialViewProps } from "../../../insight-materials";
import type { GbpPostCtaAction } from "../models";
import { GoogleBusinessProfilePostDialog } from "../posts/post-dialog";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";
import {
  gbpInsightPostDraftSeed,
  googlePostInsightPresentation,
} from "./insight-post";

function appIdFromPostAsset(asset: string) {
  return /^app:([^:]+):post$/.exec(asset)?.[1];
}

export function GoogleBusinessProfileInsightMaterial({
  preparation,
  busy,
  allowActions,
  onSave,
  section = "preview",
}: AppInsightMaterialViewProps) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const data = preparation.result?.data ?? {};
  const post =
    data.post && typeof data.post === "object"
      ? (data.post as Record<string, unknown>)
      : undefined;

  if (post) {
    return (
      <GooglePostInsightReview
        preparation={preparation}
        post={post}
        busy={busy}
        allowActions={allowActions}
        onSave={onSave}
        section={section}
      />
    );
  }

  if (section === "actions") {
    return (
      <Button size="sm" disabled={busy || !allowActions} onClick={onSave}>
        {busy ? <Spinner /> : null}
        {t("insights.postReply")}
      </Button>
    );
  }

  const reply = String(data.reply ?? "");
  const author = String(data.author ?? "");
  const comment = String(data.comment ?? "");

  return (
    <div className="space-y-3">
      {author ? (
        <p className="text-sm font-medium">
          {author}
          {data.rating != null ? ` · ${String(data.rating)}/5` : ""}
        </p>
      ) : null}
      {comment ? (
        <p className="text-sm text-muted-foreground">{comment}</p>
      ) : null}
      {reply ? <p className="text-sm">{reply}</p> : null}
    </div>
  );
}

function GooglePostInsightReview({
  preparation,
  post,
  busy,
  allowActions,
  onSave,
  section,
}: {
  preparation: AppInsightMaterialViewProps["preparation"];
  post: Record<string, unknown>;
  busy: boolean;
  allowActions: boolean;
  onSave: () => void;
  section: "preview" | "actions";
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const [open, setOpen] = useState(false);
  const [published, setPublished] = useState(false);
  const appId = appIdFromPostAsset(preparation.asset);
  const seed = gbpInsightPostDraftSeed(post);
  const presentation = googlePostInsightPresentation(
    seed.summary ?? "",
    seed.eventTitle,
  );

  const ctaAction = seed.ctaActionType as GbpPostCtaAction | undefined;
  const posted = published || Boolean(preparation.result?.editHref);

  if (section === "actions") {
    return (
      <>
        {posted ? (
          <Button size="sm" variant="outline" asChild>
            <Link href="/dashboard/google-business-profile/posts">
              {t("insights.openPosts")}
            </Link>
          </Button>
        ) : (
          <Button
            size="sm"
            disabled={busy || !allowActions || !appId}
            onClick={() => setOpen(true)}
          >
            {t("insights.reviewAndPost")}
          </Button>
        )}
        {appId ? (
          <GoogleBusinessProfilePostDialog
            appId={appId}
            open={open}
            draftSeed={seed}
            confirmLabel={t("insights.post")}
            onOpenChange={setOpen}
            onSaved={async () => {
              setPublished(true);
              onSave();
            }}
          />
        ) : null}
      </>
    );
  }

  return (
    <div className="space-y-3">
      {presentation.title ? (
        <h4 className="font-display text-xl font-medium">
          {presentation.title}
        </h4>
      ) : null}
      {presentation.markdown ? (
        <p className="whitespace-pre-wrap text-sm">{presentation.markdown}</p>
      ) : null}
      {ctaAction ? (
        <p className="text-xs text-muted-foreground">
          {t(`form.posts.cta.${ctaAction}`)}
          {seed.ctaUrl ? ` · ${seed.ctaUrl}` : ""}
        </p>
      ) : null}
    </div>
  );
}
