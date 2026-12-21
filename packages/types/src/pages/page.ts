import { languages } from "@hacado/i18n";
import * as z from "zod";
import { WithDatabaseId, WithOrganizationId } from "../database";
import {
  asOptionalField,
  Prettify,
  zAssetName,
  zNonEmptyString,
} from "../utils";
import { pageContentSchema } from "./content";

export const pageTagSchema = zNonEmptyString(
  "validation.page.tag.min",
  3,
  64,
  "validation.page.tag.max",
);

const notAllowedSlugs = [
  "admin",
  "assets",
  "api",
  "icon",
  "apple-icon",
  "favicon",
  "favicon.ico",
  "organization-not-found",
  "robots",
  "robots.txt",
  "sitemap",
  "sitemap.xml",
  "llms",
  "llms.txt",
  "llm",
  "llm.txt",
  "llms-full",
  "llms-full.txt",
];

export const pageSchema = z.object({
  title: zNonEmptyString(
    "validation.page.title.required",
    2,
    256,
    "validation.page.title.max",
  ),
  content: pageContentSchema.optional(),
  slug: zNonEmptyString("validation.page.slug.required")
    // .regex(/^[a-z0-9]+(?:[-\/][a-z0-9]+)*$/g, "page.slug.invalid")
    .regex(
      /^(?:[a-z0-9-]+|\[(?:\.{3})?[a-zA-Z0-9_-]+\])(\/(?:[a-z0-9-]+|\[(?:\.{3})?[a-zA-Z0-9_-]+\]))*$/g,
      "validation.page.slug.invalid",
    )
    .max(1024, "validation.page.slug.max")
    .refine(
      (slug) =>
        !notAllowedSlugs.some(
          (notAllowedSlug) =>
            slug.startsWith(notAllowedSlug + "/") || slug === notAllowedSlug,
        ),
      { message: "validation.page.slug.notAllowed" },
    ),
  description: zNonEmptyString(
    "validation.page.description.required",
    1,
    1024,
    "validation.page.description.max",
  ),
  keywords: zNonEmptyString(
    "validation.page.keywords.required",
    1,
    1024,
    "validation.page.keywords.max",
  ),
  featuredImage: asOptionalField(zAssetName),
  published: z.coerce.boolean<boolean>(),
  publishDate: z.coerce.date<Date>({
    error: "validation.page.publishDate.required",
  }),
  tags: z.array(pageTagSchema).optional(),
  language: z.enum(languages).optional().nullable(),
  doNotCombine: z
    .object({
      title: z.coerce.boolean<boolean>().optional(),
      description: z.coerce.boolean<boolean>().optional(),
      keywords: z.coerce.boolean<boolean>().optional(),
    })
    .optional(),
  fullWidth: z.coerce.boolean<boolean>().optional(),
  headerId: z.string().optional(),
  footerId: z.string().optional(),
});

/** The stored page returned by the admin API. Dates serialize as ISO strings. */
export const pageResponseSchema = z.looseObject({
  ...pageSchema.shape,
  _id: z.string(),
  organizationId: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

/** The list endpoint omits content and adds the public URL. */
export const pageListResponseSchema = pageResponseSchema
  .omit({ content: true })
  .extend({ url: z.string() });

export const getPageSchemaWithUniqueCheck = (
  uniqueSlugCheckFn: (slug: string) => Promise<boolean>,
  message: string,
) => {
  return z.object({
    ...pageSchema.shape,
    slug: pageSchema.shape.slug.refine(
      async (slug) => {
        if (!slug) return true;

        return await uniqueSlugCheckFn(slug);
      },
      { message },
    ),
  });
};

export type PageUpdateModel = z.infer<typeof pageSchema>;

export type Page = Prettify<
  WithOrganizationId<WithDatabaseId<PageUpdateModel>> & {
    createdAt: Date;
    updatedAt: Date;
  }
>;

export type PageMatchResult = {
  page: Page;
  params: Record<string, string>;
};

export type PageListModel = Omit<Page, "content">;
export type PageListModelWithUrl = PageListModel & {
  url: string;
};
