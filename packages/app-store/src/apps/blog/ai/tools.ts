import { randomUUID } from "node:crypto";

import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";

import { BLOG_APP_NAME } from "../const";
import { CreateBlogPostActionType, UpdateBlogPostActionType } from "../models";
import type { BlogRepositoryService } from "../service/repository-service";
import {
  formatBlogPostsForAiCorpus,
  renderBlogAiCorpusMarkdown,
} from "./corpus";

function genericProposal(
  action: string,
  title: string,
  summary: string | undefined,
  data: Record<string, unknown>,
) {
  return {
    proposal: {
      id: randomUUID(),
      kind: "generic" as const,
      title,
      summary,
      payload: {
        app: BLOG_APP_NAME,
        action,
        ...data,
      },
    },
  };
}

export const BLOG_AI_TOOL_DEFINITIONS: AppAIToolDefinition[] = [
  {
    name: "get_existing_posts",
    description:
      "Load recent published blog posts from this blog for voice/style reference. Prefer calling this when drafting or matching existing tone instead of inventing corpus. Optional excludePostId skips the post being edited.",
    ui: {
      label: "Loading existing posts…",
      labelKey: "app_blog_admin.ai.tools.loadingExistingPosts",
    },
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "number" },
        excludePostId: { type: "string" },
        query: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_blog_post",
    description: "Load a single blog post by id (read-only).",
    ui: {
      label: "Loading blog post…",
      labelKey: "app_blog_admin.ai.tools.loadingPost",
    },
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "search_blog_posts",
    description:
      "Search blog posts by query with optional published filter (read-only).",
    ui: {
      label: "Searching posts…",
      labelKey: "app_blog_admin.ai.tools.searchingPosts",
    },
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        limit: { type: "number" },
        isPublished: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_create_blog_post",
    description:
      "Propose creating a blog post (does not save). Requires post object matching blog post schema.",
    ui: {
      label: "Preparing new post…",
      labelKey: "app_blog_admin.ai.tools.proposingCreatePost",
    },
    inputSchema: {
      type: "object",
      properties: {
        post: { type: "object" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["post"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_update_blog_post",
    description:
      "Propose updating a blog post (does not save). Requires id and post object.",
    ui: {
      label: "Preparing post update…",
      labelKey: "app_blog_admin.ai.tools.proposingUpdatePost",
    },
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        post: { type: "object" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["id", "post"],
      additionalProperties: false,
    },
  },
];

export async function executeBlogAiTool(
  name: string,
  args: Record<string, unknown>,
  input: {
    appData: ConnectedAppData;
    repositoryService: BlogRepositoryService;
  },
): Promise<unknown> {
  if (name === "get_blog_post") {
    const id = typeof args.id === "string" ? args.id.trim() : "";
    if (!id) return { error: "id is required" };

    const post = await input.repositoryService.getBlogPost(id);
    if (!post) return { available: false, error: "Post not found" };

    return { available: true, post };
  }

  if (name === "search_blog_posts") {
    const limit = Math.min(
      20,
      Math.max(1, Math.floor(Number(args.limit) || 8)),
    );

    const query = typeof args.query === "string" ? args.query.trim() : "";

    const result = await input.repositoryService.getBlogPosts({
      limit,
      offset: 0,
      search: query || undefined,
      isPublished:
        typeof args.isPublished === "boolean" ? args.isPublished : undefined,
      sort: [{ id: "publicationDate", desc: true }],
    });

    return {
      available: true,
      items: result.items.map((post) => ({
        id: post._id,
        title: post.title,
        slug: post.slug,
        isPublished: post.isPublished,
        publicationDate: post.publicationDate,
      })),
      total: result.total,
    };
  }

  if (name === "propose_create_blog_post") {
    const post = args.post;
    if (!post || typeof post !== "object" || Array.isArray(post)) {
      return { error: "post object is required" };
    }

    return genericProposal(
      CreateBlogPostActionType,
      typeof args.title === "string" ? args.title : "Create blog post",
      typeof args.summary === "string" ? args.summary : undefined,
      { post },
    );
  }

  if (name === "propose_update_blog_post") {
    const id = typeof args.id === "string" ? args.id.trim() : "";
    const post = args.post;

    if (!id || !post || typeof post !== "object" || Array.isArray(post)) {
      return { error: "id and post object are required" };
    }

    return genericProposal(
      UpdateBlogPostActionType,
      typeof args.title === "string" ? args.title : "Update blog post",
      typeof args.summary === "string" ? args.summary : undefined,
      { id, post },
    );
  }

  if (name !== "get_existing_posts") {
    return { error: `Unknown blog AI tool: ${name}` };
  }

  const limit = Math.min(12, Math.max(1, Math.floor(Number(args.limit) || 6)));

  const excludePostId =
    typeof args.excludePostId === "string" ? args.excludePostId : undefined;

  const query = typeof args.query === "string" ? args.query.trim() : "";

  const recent = await input.repositoryService.getBlogPosts({
    isPublished: true,
    limit: Math.max(limit, 8),
    offset: 0,
    search: query || undefined,
    sort: [{ id: "publicationDate", desc: true }],
  });

  const corpus = formatBlogPostsForAiCorpus(recent.items, {
    excludePostId,
    limit,
  });

  return {
    available: true,
    posts: corpus,
    markdown: renderBlogAiCorpusMarkdown(corpus),
    hint: corpus.length
      ? "Match voice and tag patterns; do not copy wording."
      : "No existing posts available for style reference.",
  };
}
