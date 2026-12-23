import { richTextValueSchema } from "@hacado/rte-inline/schema";
import { aiInstructionSchema } from "@hacado/types/ai";
import { querySchema } from "@hacado/types/database";
import { zObjectId } from "@hacado/types/utils";
import * as z from "zod";
import { getBlogCommentsQuerySchema } from "./blog-comment";
import { blogPostPatchSchema, blogPostSchema } from "./blog-post";

export const blogConfigurationSchema = z.object({
  commentsEnabled: z.coerce.boolean<boolean>().default(false),
  commentsPremoderation: z.coerce.boolean<boolean>().default(true),
  sendEmailOnNewComment: z.coerce.boolean<boolean>().default(false),
});

export type BlogConfiguration = z.infer<typeof blogConfigurationSchema>;

// Get Blog Posts Action

export const getBlogPostsActionSchema = z.object({
  query: querySchema.extend({
    tag: z.string().optional(),
    isPublished: z.boolean().optional(),
  }),
});

export type GetBlogPostsAction = z.infer<typeof getBlogPostsActionSchema>;
export const GetBlogPostsActionType = "get-blog-posts" as const;

// Get Blog Post Action

export const getBlogPostActionSchema = z
  .object({
    id: zObjectId().optional(),
    slug: z.string().optional(),
  })
  .refine((data) => data.id || data.slug, {
    path: ["id", "slug"],
    message: "id_or_slug_required",
  });

export type GetBlogPostAction = z.infer<typeof getBlogPostActionSchema>;
export const GetBlogPostActionType = "get-blog-post" as const;

// Create Blog Post Action

export const createBlogPostActionSchema = z.object({
  post: blogPostSchema,
});

export type CreateBlogPostAction = z.infer<typeof createBlogPostActionSchema>;
export const CreateBlogPostActionType = "create-blog-post" as const;

// Update Blog Post Action

export const updateBlogPostActionSchema = z.object({
  id: zObjectId(),
  post: blogPostSchema,
});

export type UpdateBlogPostAction = z.infer<typeof updateBlogPostActionSchema>;
export const UpdateBlogPostActionType = "update-blog-post" as const;

// Patch Blog Post Action
export const patchBlogPostActionSchema = z.object({
  id: zObjectId(),
  post: blogPostPatchSchema,
});

export type PatchBlogPostAction = z.infer<typeof patchBlogPostActionSchema>;
export const PatchBlogPostActionType = "patch-blog-post" as const;

// Delete Blog Post Action

export const deleteBlogPostActionSchema = z.object({
  id: zObjectId(),
});

export type DeleteBlogPostAction = z.infer<typeof deleteBlogPostActionSchema>;
export const DeleteBlogPostActionType = "delete-blog-post" as const;

// Delete Selected Blog Posts Action
export const deleteSelectedBlogPostsActionSchema = z.object({
  ids: z.array(zObjectId()),
});

export type DeleteSelectedBlogPostsAction = z.infer<
  typeof deleteSelectedBlogPostsActionSchema
>;

export const DeleteSelectedBlogPostsActionType = "delete-blog-posts" as const;

// Check Blog Post Slug Unique Action

export const checkBlogPostSlugUniqueActionSchema = z.object({
  slug: z.string().min(1, "slug_required"),
  id: zObjectId().optional(),
});

export type CheckBlogPostSlugUniqueAction = z.infer<
  typeof checkBlogPostSlugUniqueActionSchema
>;

export const CheckBlogPostSlugUniqueActionType =
  "check-blog-post-slug-unique" as const;

// Get Blog Tags Action

export const getBlogTagsActionSchema = z.object({
  sortBy: z.enum(["alphabetical", "count"]).optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
});

export type GetBlogTagsAction = z.infer<typeof getBlogTagsActionSchema>;
export const GetBlogTagsActionType = "get-blog-tags" as const;

// Set Configuration Action

export const setConfigurationActionSchema = z.object({
  configuration: blogConfigurationSchema,
});

export type SetConfigurationAction = z.infer<
  typeof setConfigurationActionSchema
>;

export const SetConfigurationActionType = "set-configuration" as const;

// Get Blog Comments Action

export const getBlogCommentsActionSchema = z.object({
  query: getBlogCommentsQuerySchema,
});

export type GetBlogCommentsAction = z.infer<typeof getBlogCommentsActionSchema>;
export const GetBlogCommentsActionType = "get-blog-comments" as const;

// Approve Blog Comment Action

export const approveBlogCommentActionSchema = z.object({
  id: zObjectId(),
});

export type ApproveBlogCommentAction = z.infer<
  typeof approveBlogCommentActionSchema
>;

export const ApproveBlogCommentActionType = "approve-blog-comment" as const;

// Reject Blog Comment Action

export const rejectBlogCommentActionSchema = z.object({
  id: zObjectId(),
});

export type RejectBlogCommentAction = z.infer<
  typeof rejectBlogCommentActionSchema
>;

export const RejectBlogCommentActionType = "reject-blog-comment" as const;

// Delete Blog Comment Action

export const deleteBlogCommentActionSchema = z.object({
  id: zObjectId(),
});

export type DeleteBlogCommentAction = z.infer<
  typeof deleteBlogCommentActionSchema
>;

export const DeleteBlogCommentActionType = "delete-blog-comment" as const;

// Delete Selected Blog Comments Action

export const deleteSelectedBlogCommentsActionSchema = z.object({
  ids: z.array(zObjectId()),
});

export type DeleteSelectedBlogCommentsAction = z.infer<
  typeof deleteSelectedBlogCommentsActionSchema
>;

export const DeleteSelectedBlogCommentsActionType =
  "delete-blog-comments" as const;

// Approve Selected Blog Comments Action

export const approveSelectedBlogCommentsActionSchema = z.object({
  ids: z.array(zObjectId()),
});

export type ApproveSelectedBlogCommentsAction = z.infer<
  typeof approveSelectedBlogCommentsActionSchema
>;

export const ApproveSelectedBlogCommentsActionType =
  "approve-blog-comments" as const;

// Reject Selected Blog Comments Action

export const rejectSelectedBlogCommentsActionSchema = z.object({
  ids: z.array(zObjectId()),
});

export type RejectSelectedBlogCommentsAction = z.infer<
  typeof rejectSelectedBlogCommentsActionSchema
>;

export const RejectSelectedBlogCommentsActionType =
  "reject-blog-comments" as const;

// Blog AI Generate Action

export const blogAiGenerateActionSchema = z.object({
  actionId: z.string().min(1),
  instruction: aiInstructionSchema.optional(),
  postId: zObjectId().optional(),
  title: z.string().optional(),
  slug: z.string().optional(),
  tags: z.array(z.string()).optional(),
  content: richTextValueSchema.optional(),
  contentText: z.string().max(50_000).optional(),
  // process route parseJSON revives ISO strings to Date
  publicationDate: z.union([z.string(), z.date()]).optional(),
  isPublished: z.boolean().optional(),
  featuredImage: z.string().optional(),
});

export type BlogAiGenerateAction = z.infer<typeof blogAiGenerateActionSchema>;
export const BlogAiGenerateActionType = "blog-ai-generate" as const;
