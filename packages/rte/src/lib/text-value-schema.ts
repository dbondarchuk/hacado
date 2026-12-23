import * as z from "zod";

/** Shared formatting for individual runs in the inline and multiline editors. */
export const textMarksSchema = z
  .object({
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
    strikethrough: z.boolean().optional(),
    code: z.boolean().optional(),
    superscript: z.boolean().optional(),
    subscript: z.boolean().optional(),
    color: z.string().optional(),
    backgroundColor: z.string().optional(),
    fontFamily: z.string().optional(),
    fontSize: z.union([z.string(), z.number()]).optional(),
    fontWeight: z.union([z.string(), z.number()]).optional(),
    letterSpacing: z.string().optional(),
    textTransform: z.string().optional(),
    lineHeight: z.union([z.string(), z.number()]).optional(),
  })
  .strict();

export const textRunSchema = z
  .object({
    text: z.string().describe("Text in this run."),
    marks: textMarksSchema
      .optional()
      .describe("Formatting applied to this run."),
  })
  .strict();

export const bodyInlineSchema = textRunSchema
  .extend({
    kind: z
      .enum(["date", "equation"])
      .optional()
      .describe("Legacy inline content kind."),
    url: z.string().optional().describe("Link target for this run."),
    title: z.string().optional(),
    newTab: z.boolean().optional(),
    break: z.boolean().optional().describe("A hard line break."),
  })
  .passthrough();

export const bodyBlockSchema: z.ZodTypeAny = z
  .object({
    type: z
      .enum([
        "paragraph",
        "heading",
        "quote",
        "list",
        "listItem",
        "code",
        "image",
        "table",
        "tableRow",
        "tableCell",
        "rule",
        "toggle",
        "equation",
      ])
      .describe(
        "Use content for paragraph, heading and code; children for quote, list, listItem, table, tableRow and tableCell; src for image. Rule has no content. Toggle and equation may occur in legacy content.",
      ),
    content: z
      .array(bodyInlineSchema)
      .optional()
      .describe(
        "Inline runs for paragraph, heading, or code. Example: [{ text: 'Hello ', marks: { bold: true } }, { text: 'link', url: '/page' }]. Code uses a single text run and optional language.",
      ),
    children: z
      .array(z.lazy(() => bodyBlockSchema))
      .optional()
      .describe(
        "Nested blocks with the same shape: quote contains paragraphs; list contains listItem; listItem contains paragraphs and nested lists; table contains tableRow; tableRow contains tableCell; tableCell contains blocks. Example list: { type: 'list', ordered: false, children: [{ type: 'listItem', children: [{ type: 'paragraph', content: [{ text: 'Item' }] }] }] }.",
      ),
    level: z
      .number()
      .int()
      .min(1)
      .max(6)
      .optional()
      .describe("Heading level 1 through 6."),
    ordered: z.boolean().optional().describe("Whether a list is numbered."),
    start: z.number().optional(),
    listStyleType: z.string().optional(),
    checked: z.boolean().optional(),
    align: z.string().optional(),
    indent: z.number().optional(),
    lineHeight: z.union([z.string(), z.number()]).optional(),
    language: z.string().optional(),
    codeMeta: z.string().optional(),
    src: z.string().optional(),
    alt: z.string().optional(),
    title: z.string().optional(),
    caption: z.string().optional(),
    width: z.union([z.string(), z.number()]).optional(),
    linkUrl: z.string().optional(),
    linkTitle: z.string().optional(),
    linkNewTab: z.boolean().optional(),
    colSizes: z.array(z.number()).optional(),
    colSpan: z.number().optional(),
    rowSpan: z.number().optional(),
    header: z.boolean().optional(),
    background: z.string().optional(),
    borders: z.record(z.string(), z.unknown()).optional(),
    size: z.number().optional(),
    marginLeft: z.number().optional(),
  })
  .passthrough();

export const richTextValueSchema = z.array(bodyBlockSchema);

export const inlineTextValueSchema = z.union([
  z.string().describe("Plain inline text. Use a single line."),
  z
    .array(
      z
        .object({
          type: z.literal("paragraph"),
          content: z.array(textRunSchema),
        })
        .strict(),
    )
    .min(1)
    .max(1),
]);
