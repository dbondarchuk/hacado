import * as z from "zod";
import { WithDatabaseId, WithOrganizationId } from "../database";
import { Prettify } from "../utils";
import { pageContentSchema } from "./content";

export const pageFooterSchema = z.object({
  name: z
    .string({ error: "validation.page.footers.name.required" })
    .min(2, "validation.page.footers.name.min")
    .max(256, "validation.page.footers.name.max"),
  content: pageContentSchema.optional(),
});

export const pageFooterResponseSchema = z.looseObject({
  ...pageFooterSchema.shape,
  _id: z.string(),
  organizationId: z.string(),
  updatedAt: z.date(),
});

export const pageFooterListResponseSchema = pageFooterResponseSchema
  .omit({ content: true })
  .extend({ usedCount: z.number().int() });

export const getPageFooterSchemaWithUniqueNameCheck = (
  uniqueNameCheckFn: (name: string, id?: string) => Promise<boolean>,
  message: string,
) => {
  return z.object({
    ...pageFooterSchema.shape,
    name: pageFooterSchema.shape.name.refine(
      async (name) => {
        if (!name) return true;

        return uniqueNameCheckFn(name);
      },
      { message },
    ),
  });
};

export type PageFooterUpdateModel = z.infer<typeof pageFooterSchema>;

export type PageFooter = Prettify<
  WithOrganizationId<WithDatabaseId<PageFooterUpdateModel>> & {
    updatedAt: Date;
  }
>;

export type PageFooterListModel = Omit<PageFooter, "content"> & {
  usedCount: number;
};
