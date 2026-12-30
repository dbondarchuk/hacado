"use client";

import { useI18n } from "@hacado/i18n/client";
import { AssetFileCardSkeleton } from "@hacado/ui-admin/asset-file-card";
import { AssetPreview } from "@hacado/ui-admin/asset-preview";
import { MobileRowCard } from "@hacado/ui-admin/data-table";
import { EmptyState } from "@hacado/ui-admin/empty-state";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { Pencil, Plus, Trash } from "lucide-react";
import { GoogleBusinessProfilePageControls } from "../components/page-controls";
import type { GbpPost, GbpPostCtaAction } from "../models";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

function topicLabel(
  t: (
    key:
      | "form.posts.topics.STANDARD"
      | "form.posts.topics.EVENT"
      | "form.posts.topics.OFFER",
  ) => string,
  topic?: string,
) {
  if (topic === "EVENT" || topic === "OFFER" || topic === "STANDARD") {
    return t(`form.posts.topics.${topic}`);
  }

  return topic || "—";
}

function ctaLabel(
  t: (key: `form.posts.cta.${GbpPostCtaAction}`) => string,
  action?: string,
) {
  if (
    action === "BOOK" ||
    action === "ORDER" ||
    action === "SHOP" ||
    action === "LEARN_MORE" ||
    action === "SIGN_UP" ||
    action === "CALL"
  ) {
    return t(`form.posts.cta.${action}`);
  }

  return undefined;
}

function PostCard({
  post,
  onEdit,
  onDelete,
}: {
  post: GbpPost;
  onEdit: (post: GbpPost) => void;
  onDelete: (post: GbpPost) => void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const cta = ctaLabel(t, post.callToAction?.actionType);

  return (
    <MobileRowCard
      title={topicLabel(t, post.topicType)}
      status={
        post.state ? (
          <Badge size="sm" variant="secondary">
            {post.state}
          </Badge>
        ) : undefined
      }
      footer={
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(post)}
          >
            <Pencil className="size-4" />
            {t("form.posts.edit")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => onDelete(post)}
          >
            <Trash className="size-4" />
            {t("form.posts.delete")}
          </Button>
        </div>
      }
    >
      <div className="flex items-start gap-3 text-left">
        {post.mediaUrl ? (
          <div className="size-16 shrink-0 overflow-hidden rounded-md bg-muted">
            <AssetPreview
              src={post.mediaUrl}
              mimeType="image/jpeg"
              className="size-16 object-cover"
            />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          {post.eventTitle ? (
            <p className="mb-1 font-medium text-foreground">
              {post.eventTitle}
            </p>
          ) : null}

          <p className="whitespace-pre-wrap break-words text-foreground">
            {post.summary || "—"}
          </p>
          {cta ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {cta}
              {post.callToAction?.url ? ` · ${post.callToAction.url}` : ""}
            </p>
          ) : null}
        </div>
      </div>
    </MobileRowCard>
  );
}

export function GoogleBusinessProfilePostsList({
  posts,
  loading,
  page,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  onCreate,
  onEdit,
  onDelete,
}: {
  posts: GbpPost[];
  loading: boolean;
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onCreate: () => void;
  onEdit: (post: GbpPost) => void;
  onDelete: (post: GbpPost) => void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  if (loading && posts.length === 0) {
    return (
      <div className="flex w-full flex-col gap-2">
        <AssetFileCardSkeleton />
        <AssetFileCardSkeleton />
        <AssetFileCardSkeleton />
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <EmptyState
        title={t("form.posts.empty")}
        action={
          <Button type="button" onClick={onCreate}>
            <Plus className="h-4 w-4" />
            {t("form.posts.create")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-2">
      {posts.map((post) => (
        <PostCard
          key={post.name}
          post={post}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
      <GoogleBusinessProfilePageControls
        page={page}
        hasPrevious={hasPrevious}
        hasNext={hasNext}
        disabled={loading}
        onPrevious={onPrevious}
        onNext={onNext}
      />
    </div>
  );
}
