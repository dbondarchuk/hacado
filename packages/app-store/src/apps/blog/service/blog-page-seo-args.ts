import { bodyTextToString } from "@hacado/rte/body-value";

import type {
  ConnectedAppData,
  IConnectedAppProps,
  PageSeoArguments,
} from "@hacado/types/apps";
import type { Page } from "@hacado/types/pages";
import { getWebsiteUrl } from "@hacado/utils/website";
import { blogPostsListFixtures } from "../blocks/fixtures";
import { BlogPost } from "../models/blog-post";
import { pageUsesBlogApp } from "./blog-sitemap";
import { BlogRepositoryService } from "./repository-service";

/** First non-empty lines of extracted content, regardless of their block type. */
export function blogPostContentDescription(value: unknown, max = 3): string {
  const text = value == null ? "" : bodyTextToString(value);

  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, Math.max(0, max))
    .join(" ");
}

/** Limit the post description to 150 characters, preferring a word boundary. */
export function blogPostMetaDescription(description: string): string {
  const characters = Array.from(description.trim());
  if (characters.length <= 150) return characters.join("");

  const prefix = characters.slice(0, 150).join("");
  if (/\s/u.test(characters[150])) return prefix.trimEnd();

  const boundary = prefix.search(/\s+\S*$/u);
  return boundary > 0 ? prefix.slice(0, boundary) : prefix;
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

export function provideBlogPageSeoDemoArguments(
  appData: ConnectedAppData,
): PageSeoArguments | undefined {
  if (appData.status !== "connected") return undefined;

  const post = blogPostsListFixtures[0];
  const postDescription =
    blogPostContentDescription(post.content) ||
    "Practical tips for managing your time and reaching your goals.";

  return {
    postTitle: post.title,
    postSlug: post.slug,
    postTags: (post.tags ?? []).join(", "),
    postAuthor: post.author.type === "custom" ? post.author.name : "",
    postDescription,
    postMetaDescription: blogPostMetaDescription(postDescription),
    postFeaturedImage: post.featuredImage ?? "",
    featuredImage: post.featuredImage,
  };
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
    postMetaDescription: blogPostMetaDescription(postDescription),
    postFeaturedImage: postFeaturedImage ?? "",
    featuredImage: postFeaturedImage,
  };
}
