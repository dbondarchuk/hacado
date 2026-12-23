import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { normalizeRichTextValue } from "@hacado/rte-inline/markdown";
import { richTextValueSchema } from "@hacado/rte-inline/schema";
import type { UseFormReturn } from "react-hook-form";
import type { BlogPostUpdateModel } from "../models";
import type { BlogAiProposal } from "./schema";

export type ApplyBlogProposalInput = {
  form: UseFormReturn<BlogPostUpdateModel>;
  slugManuallyChanged: boolean;
  onSlugManualChange: () => void;
  generateSlug: (title: string) => string;
};

function isAvoProposal(
  proposal: AvoProposal | BlogAiProposal,
): proposal is AvoProposal {
  return "kind" in proposal && "payload" in proposal;
}

function asBlogFields(
  proposal: AvoProposal | BlogAiProposal,
): Partial<BlogAiProposal> {
  if (!isAvoProposal(proposal)) {
    return proposal;
  }

  const payload = proposal.payload;

  if (!payload || typeof payload !== "object") return {};

  const post =
    "post" in payload &&
    payload.post &&
    typeof payload.post === "object" &&
    !Array.isArray(payload.post)
      ? payload.post
      : payload;

  return post as Partial<BlogAiProposal>;
}

export async function applyBlogProposalToForm(
  input: ApplyBlogProposalInput,
  proposal: AvoProposal | BlogAiProposal,
  featuredImage?: string,
) {
  const fields = asBlogFields(proposal);
  const resolved: BlogAiProposal & { featuredImage?: string } = {
    ...(fields as BlogAiProposal),
    featuredImage:
      featuredImage ?? (fields as { featuredImage?: string }).featuredImage,
  };

  const { form, slugManuallyChanged, onSlugManualChange, generateSlug } = input;
  const nextContent =
    resolved.content != null || resolved.contentMarkdown != null
      ? normalizeRichTextValue(
          resolved.content != null
            ? richTextValueSchema.parse(resolved.content)
            : resolved.contentMarkdown,
        )
      : undefined;

  if (resolved.title != null) {
    form.setValue("title", resolved.title, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  const nextSlug =
    resolved.slug?.trim() ||
    (resolved.title && !slugManuallyChanged
      ? generateSlug(resolved.title)
      : undefined);

  if (nextSlug) {
    if (resolved.slug?.trim()) {
      onSlugManualChange();
    }

    form.setValue("slug", nextSlug, {
      shouldDirty: true,
      shouldValidate: true,
    });

    await form.trigger("slug");
  }

  if (resolved.tags) {
    form.setValue("tags", resolved.tags, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  if (nextContent) {
    form.setValue("content", nextContent, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  if (resolved.publicationDate) {
    const date = new Date(resolved.publicationDate);
    if (!Number.isNaN(date.getTime())) {
      form.setValue("publicationDate", date, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  }

  if (typeof resolved.isPublished === "boolean") {
    form.setValue("isPublished", resolved.isPublished, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  if (resolved.featuredImage) {
    form.setValue("featuredImage", resolved.featuredImage, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }
}

export async function applyBlogAvoFormFill(
  input: ApplyBlogProposalInput,
  proposal: AvoProposal,
) {
  await applyBlogProposalToForm(input, proposal);
}
