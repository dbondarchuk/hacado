import { toAbsoluteWebsiteUrl } from "@hacado/utils/website";
import type { BlogPost } from "../../models/blog-post";

export function shouldGeneratePostJsonLd(args: {
  enabled?: boolean;
  post: BlogPost | null;
  postLink: string | null;
  path?: string;
  slug?: string;
  preview?: unknown;
}) {
  if (
    !args.enabled ||
    !args.post?.isPublished ||
    !args.postLink ||
    args.preview
  ) {
    return false;
  }

  if (!args.slug || args.slug !== args.post.slug || !args.path) return false;

  return (
    args.postLink.replace(/^\/+|\/+$/g, "") ===
    args.path.replace(/^\/+|\/+$/g, "")
  );
}

export type BlogPostJsonLd = {
  "@context": string;
  "@type": string;
  "@id": string;
  headline: string;
  url: string;
  mainEntityOfPage: { "@type": string; "@id": string };
  datePublished?: string;
  dateModified?: string;
  author?: { "@type": string; name: string };
  publisher?: { "@type": string; name: string; url: string };
  image?: string;
};

export function blogPostJsonLd(args: {
  post: BlogPost;
  websiteUrl: string;
  postLink: string;
  authorName?: string | null;
  publisherName?: string | null;
}): BlogPostJsonLd {
  const { post, websiteUrl, postLink, authorName, publisherName } = args;
  const url = toAbsoluteWebsiteUrl(websiteUrl, postLink);
  const date = new Date(post.publicationDate);
  const modified = post.updatedAt ? new Date(post.updatedAt) : null;
  const validModified =
    modified &&
    !Number.isNaN(modified.getTime()) &&
    (Number.isNaN(date.getTime()) || modified >= date);

  const image = post.featuredImage?.trim();
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    headline: post.title,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    ...(Number.isNaN(date.getTime())
      ? {}
      : { datePublished: date.toISOString() }),
    ...(validModified ? { dateModified: modified.toISOString() } : {}),
    ...(authorName?.trim()
      ? { author: { "@type": "Person", name: authorName.trim() } }
      : {}),
    ...(publisherName?.trim()
      ? {
          publisher: {
            "@type": "Organization",
            name: publisherName.trim(),
            url: websiteUrl,
          },
        }
      : {}),
    ...(image ? { image: toAbsoluteWebsiteUrl(websiteUrl, image) } : {}),
  };
}

export function serializeBlogPostJsonLd(data: BlogPostJsonLd) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
