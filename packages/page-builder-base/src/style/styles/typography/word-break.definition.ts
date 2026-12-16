import * as z from "zod";
export const wordBreakKeys = [
  "normal",
  "break-all",
  "keep-all",
  "break-word",
] as const;

export const WordBreakSchema = z.enum(wordBreakKeys);
export const wordBreakStyleDefinition = {
  name: "wordBreak",
  label: "builder.pageBuilder.styles.properties.wordBreak",
  description: "CSS word-break for long words/URLs",
  category: "typography",
  schema: WordBreakSchema,
} as const;
