import * as z from "zod";

/** Legacy data remains accepted at runtime but is omitted from Avo's schema. */
export const aiLegacyOnly = <T extends z.ZodTypeAny>(schema: T) =>
  schema.meta({ aiLegacyOnly: true });
