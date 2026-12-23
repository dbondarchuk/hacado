import {
  bodyTextToString,
  isBodyTextValue,
} from "@hacado/rte-inline/body-value";
import { plateValueToPlainTextBlocks } from "@hacado/rte/plain-text";
import type {
  ConnectedAppData,
  IConnectedAppProps,
  PageSeoArguments,
} from "@hacado/types/apps";
import type { Page } from "@hacado/types/pages";
import { getWebsiteUrl } from "@hacado/utils/website";
import { BlogPost } from "../models/blog-post";
import { pageUsesBlogApp } from "./blog-sitemap";
import { BlogRepositoryService } from "./repository-service";

/** First non-empty lines of extracted content, regardless of their block type. */
export function blogPostContentDescription(value: unknown, max = 3): string {
  const text = isBodyTextValue(value)
    ? bodyTextToString(value)
    : Array.isArray(value)
      ? plateValueToPlainTextBlocks(
          value as Parameters<typeof plateValueToPlainTextBlocks>[0],
        ).join("\n")
      : bodyTextToString(value);

  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, Math.max(0, max))
    .join(" ");
}

function toAbsoluteWebsiteUrl(websiteUrl: string, pathOrUrl: string): string {
  const trimmed = pathOrUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  const base = websiteUrl.replace(/\/$/, "");
  const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

async function getPostAuthorName(
  post: BlogPost,
  props: IConnectedAppProps,
): Promise<string | undefined> {
  if (post.author.type === "member") {
    const member = await props.services.teamService.getMemberById(
      post.author.memberId,
    );

    return member?.name;
  }

  return post.author.name.trim();
}

export async function provideBlogPageSeoArguments(
  props: IConnectedAppProps,
  page: Page,
  params: Record<string, string>,
  appData: ConnectedAppData,
): Promise<PageSeoArguments | undefined> {
  if (appData.status !== "connected") return undefined;

  const slug = params.slug;
  if (!slug) return undefined;
  if (!pageUsesBlogApp(page, appData._id)) return undefined;

  const repository = new BlogRepositoryService(
    appData._id,
    appData.organizationId,
    props.getDbConnection,
    props.services,
  );

  const post = await repository.getBlogPost(undefined, slug);
  if (!post || !post.isPublished) return undefined;

  const postAuthor = (await getPostAuthorName(post, props)) ?? undefined;

  const postDescription = blogPostContentDescription(post.content);

  let postFeaturedImage: string | undefined;
  if (post.featuredImage?.trim()) {
    const organization =
      await props.services.organizationService.getOrganization();

    if (organization) {
      postFeaturedImage = toAbsoluteWebsiteUrl(
        getWebsiteUrl(organization),
        post.featuredImage,
      );
    }
  }

  return {
    postTitle: post.title,
    postSlug: post.slug,
    postTags: (post.tags ?? []).join(", "),
    postAuthor: postAuthor ?? "",
    postDescription: postDescription ?? "",
    postFeaturedImage: postFeaturedImage ?? "",
    featuredImage: postFeaturedImage,
  };
}
