import { richTextValueSchema } from "@hacado/rte/schema";
import { randomUUID } from "node:crypto";
import * as z from "zod";
import { normalizeBlogContent } from "../rich-content";

import {
  paginationHint,
  paginationMeta,
  parseLimit,
  parseOffset,
  parseSort,
} from "@hacado/ai-tools";
import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";
import { withAppAiToolsAuth } from "../../../lib/app-ai-tool-auth";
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

// Reuse the editor schema so app-level Avo tools expose the same block and mark
// vocabulary as the blog editor, including recursive nested lists and tables.
const {
  $schema: _schema,
  $defs: richTextDefs,
  ...richTextJsonSchema
} = z.toJSONSchema(richTextValueSchema, { unrepresentable: "any" });

const blogPostToolSchema = {
  type: "object",
  description:
    "Blog post fields. For content, supply the entire rich-text value; preserve all unchanged blocks and formatting.",
  properties: { content: richTextJsonSchema },
  additionalProperties: true,
};

const blogAiToolDefinitions: AppAIToolDefinition[] = [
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
    description: [
      "Search blog posts by query with optional published filter (read-only).",
      "Supports limit/offset and sortBy title|slug|publicationDate|createdAt with sortDesc.",
      "Returns total/hasMore/nextOffset for pagination.",
    ].join(" "),
    ui: {
      label: "Searching posts…",
      labelKey: "app_blog_admin.ai.tools.searchingPosts",
    },
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        isPublished: { type: "boolean" },
        limit: { type: "number" },
        offset: { type: "number" },
        sortBy: { type: "string" },
        sortDesc: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_create_blog_post",
    description:
      "Propose creating a blog post (does not save). Use this when the user wants a blog post or article. Requires post object matching blog post schema.",
    priority: 8,
    routingHint: "Use when the user wants a blog post or article.",
    ui: {
      label: "Preparing new post…",
      labelKey: "app_blog_admin.ai.tools.proposingCreatePost",
    },
    inputSchema: {
      type: "object",
      properties: {
        post: blogPostToolSchema,
        title: { type: "string" },
        summary: { type: "string" },
      },
      $defs: richTextDefs,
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
        post: blogPostToolSchema,
        title: { type: "string" },
        summary: { type: "string" },
      },
      $defs: richTextDefs,
      required: ["id", "post"],
      additionalProperties: false,
    },
  },
];

export const BLOG_AI_TOOL_DEFINITIONS = withAppAiToolsAuth(
  blogAiToolDefinitions,
  { resource: "page", action: "update" },
);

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

    return {
      available: true,
      post: { ...post, content: normalizeBlogContent(post.content) },
    };
  }

  if (name === "search_blog_posts") {
    const limit = parseLimit(args, { defaultLimit: 8, maxLimit: 20 });
    const offset = parseOffset(args);
    const query = typeof args.query === "string" ? args.query.trim() : "";
    const sort = parseSort(
      args,
      ["title", "slug", "publicationDate", "createdAt"],
      { id: "publicationDate", desc: true },
    );

    const result = await input.repositoryService.getBlogPosts({
      limit,
      offset,
      search: query || undefined,
      isPublished:
        typeof args.isPublished === "boolean" ? args.isPublished : undefined,
      sort,
    });

    const items = result.items.map((post) => ({
      id: post._id,
      title: post.title,
      slug: post.slug,
      isPublished: post.isPublished,
      publicationDate: post.publicationDate,
    }));

    const paging = paginationMeta({
      total: result.total,
      limit,
      offset,
      itemCount: items.length,
    });

    return {
      available: true,
      items,
      ...paging,
      hint: paginationHint(paging.hasMore),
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
