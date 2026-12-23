import { richTextValueSchema } from "@hacado/rte-inline/schema";
import {
  WithDatabaseId,
  WithOrganizationId,
  WithTotal,
} from "@hacado/types/database";
import {
  Prettify,
  zNonEmptyString,
  zObjectId,
  zUniqueArray,
} from "@hacado/types/utils";
import * as z from "zod";
import { BlogAdminAllKeys } from "../translations/types";

export const blogPostTagSchema = zNonEmptyString(
  "app_blog_admin.validation.post.tag.min" satisfies BlogAdminAllKeys,
  2,
).max(64, "app_blog_admin.validation.post.tag.max" satisfies BlogAdminAllKeys);

export const blogPostAuthorMemberSchema = z.object({
  type: z.literal("member"),
  memberId: zObjectId(
    "app_blog_admin.validation.post.author.required" satisfies BlogAdminAllKeys,
  ),
});

export const blogPostAuthorCustomSchema = z.object({
  type: z.literal("custom"),
  name: zNonEmptyString(
    "app_blog_admin.validation.post.author.required" satisfies BlogAdminAllKeys,
    1,
    256,
    "app_blog_admin.validation.post.authorName.max" satisfies BlogAdminAllKeys,
  ),
});

export const blogPostAuthorSchema = z.discriminatedUnion("type", [
  blogPostAuthorMemberSchema,
  blogPostAuthorCustomSchema,
]);

export type BlogPostAuthor = z.infer<typeof blogPostAuthorSchema>;

export const blogPostSchema = z.object({
  title: zNonEmptyString(
    "app_blog_admin.validation.post.title.required" satisfies BlogAdminAllKeys,
    1,
  ).max(
    256,
    "app_blog_admin.validation.post.title.max" satisfies BlogAdminAllKeys,
  ),
  slug: zNonEmptyString(
    "app_blog_admin.validation.post.slug.required" satisfies BlogAdminAllKeys,
    1,
  )
    .max(
      256,
      "app_blog_admin.validation.post.slug.max" satisfies BlogAdminAllKeys,
    )
    .regex(
      /^(?:[a-z0-9-]+|\[(?:\.{3})?[a-zA-Z0-9_-]+\])(\/(?:[a-z0-9-]+|\[(?:\.{3})?[a-zA-Z0-9_-]+\]))*$/g,
      "app_blog_admin.validation.post.slug.pattern" satisfies BlogAdminAllKeys,
    ),
  content: z
    .union([richTextValueSchema, z.any().meta({ aiLegacyOnly: true })])
    .optional()
    .describe(
      "Blog post body as rich-text blocks. Preserve existing formatting, links, images and tables. Replacing this value replaces the entire body.",
    ),
  isPublished: z.coerce.boolean<boolean>(),
  publicationDate: z.coerce.date<Date>(
    "app_blog_admin.validation.post.publicationDate.required" satisfies BlogAdminAllKeys,
  ),
  tags: zUniqueArray(
    z.array(blogPostTagSchema),
    (tag) => tag?.toLocaleLowerCase(),
    "app_blog_admin.validation.post.tag.unique" satisfies BlogAdminAllKeys,
  ).optional(),
  author: blogPostAuthorSchema,
  featuredImage: z.string().optional(),
});

/** Omitted fields remain unchanged; nested values and arrays are replaced. */
export const blogPostPatchSchema = blogPostSchema
  .partial()
  .strict()
  .refine((post) => Object.values(post).some((value) => value !== undefined), {
    message: "At least one post field is required",
  })
  .describe(
    "Supply at least one post field. Nested values and arrays are replaced.",
  );

export const getBlogPostSchemaWithUniqueCheck = (
  uniqueSlugCheckFn: (slug: string) => Promise<boolean>,
  message: string = "app_blog_admin.validation.post.slug.unique" satisfies BlogAdminAllKeys,
) => {
  return blogPostSchema.superRefine(async (args, ctx) => {
    if (!args.slug) return;

    const isUnique = await uniqueSlugCheckFn(args.slug);
    if (!isUnique) {
      ctx.addIssue({
        code: "custom",
        path: ["slug"],
        message,
      });
    }
  });
};

export type BlogPostUpdateModel = z.infer<typeof blogPostSchema>;
export type BlogPostPatchModel = z.infer<typeof blogPostPatchSchema>;

export type BlogPostEntity = WithOrganizationId<
  WithDatabaseId<BlogPostUpdateModel>
> & {
  appId: string;
  createdAt: Date;
  updatedAt: Date;
  /** Approved comments count (aggregated on read). */
  commentsCount?: number;
  /** All comments count (aggregated on read, admin). */
  totalCommentsCount?: number;
};

export type BlogPost = Prettify<BlogPostEntity>;
export type BlogPostResponse = BlogPost | null;
export type BlogPostListResponse = WithTotal<BlogPost>;
