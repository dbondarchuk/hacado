import { richTextValueSchema } from "@hacado/rte-inline/schema";
import assert from "node:assert/strict";
import test from "node:test";
import type { UseFormReturn } from "react-hook-form";
import { getShortPostContent } from "../blocks/post-content/get-short-post-content";
import type { BlogPostUpdateModel } from "../models/blog-post";
import { applyBlogProposalToForm } from "./apply-blog-proposal";
import { blogContentToPlainText } from "./corpus";
import { buildBlogAiSystemPrompt, buildBlogAiUserPrompt } from "./prompts";
import { parseBlogAiProposalText } from "./schema";
import { BLOG_AI_TOOL_DEFINITIONS } from "./tools";

const content = [
  { type: "heading", level: 2, content: [{ text: "Care" }] },
  {
    type: "paragraph",
    align: "center",
    content: [
      {
        text: "Hello",
        marks: { bold: true, color: "#123456", fontFamily: "serif" },
      },
      { text: " details", url: "/details", newTab: true },
    ],
  },
  { type: "image", src: "/photo.jpg", width: 320, caption: "Example" },
  {
    type: "table",
    colSizes: [150],
    children: [
      {
        type: "tableRow",
        children: [
          {
            type: "tableCell",
            header: true,
            children: [{ type: "paragraph", content: [{ text: "Cell" }] }],
          },
        ],
      },
    ],
  },
];

function fakeForm() {
  const values: Record<string, unknown> = {};
  const form = {
    setValue: (key: string, value: unknown) => {
      values[key] = value;
    },
    trigger: async () => true,
  } as unknown as UseFormReturn<BlogPostUpdateModel>;

  return {
    values,
    input: {
      form,
      slugManuallyChanged: false,
      onSlugManualChange() {},
      generateSlug: (title: string) => title.toLowerCase(),
    },
  };
}

test("blog AI accepts, sees, and applies structured content without losing formatting", async () => {
  assert.equal(richTextValueSchema.safeParse(content).success, true);
  const proposal = parseBlogAiProposalText(
    JSON.stringify({ content, summary: "Updated the post." }),
  );

  const { values, input } = fakeForm();
  await applyBlogProposalToForm(input, proposal);
  assert.deepEqual(values.content, content);
  const prompt = buildBlogAiUserPrompt({
    actionId: "custom_instruction",
    instruction: "Edit the first line",
    draft: { content: content as any },
  });

  assert.match(prompt, /#123456/);
  assert.match(prompt, /colSizes/);
  assert.match(buildBlogAiSystemPrompt(), /Preserve all unaffected blocks/);
});

test("Avo nested post proposals apply rich text and Markdown remains a fallback", async () => {
  const { values, input } = fakeForm();
  await applyBlogProposalToForm(input, {
    kind: "generic",
    payload: { app: "blog", post: { content } },
  } as any);

  assert.deepEqual(values.content, content);
  await applyBlogProposalToForm(input, { contentMarkdown: "**Hello**" });
  assert.deepEqual(values.content, [
    { type: "paragraph", content: [{ text: "Hello", marks: { bold: true } }] },
  ]);

  await applyBlogProposalToForm(input, {
    content: content as any,
    contentMarkdown: "plain",
  });

  assert.deepEqual(values.content, content);
  await assert.rejects(() =>
    applyBlogProposalToForm(input, { content: [{ type: "unknown" }] } as any),
  );
});

test("excerpts and corpus handle both legacy and current paragraphs", () => {
  const legacy = [
    { type: "p", children: [{ text: "Old post" }] },
    { type: "h2", children: [{ text: "Heading" }] },
  ];

  const options = {
    showShort: true,
    maxParagraphs: 2,
    showOnlyTextParagraphs: true,
  };

  assert.deepEqual(getShortPostContent(legacy, options), [legacy[0]]);
  assert.deepEqual(getShortPostContent(content, options), [content[1]]);
  assert.match(blogContentToPlainText(content), /Hello details/);
  assert.match(blogContentToPlainText(legacy), /Old post/);
});

test("blog Avo tools publish the recursive rich-text schema", () => {
  const tool = BLOG_AI_TOOL_DEFINITIONS.find(
    (item) => item.name === "propose_update_blog_post",
  )!;

  const root = tool.inputSchema as any;
  assert.ok(root.$defs);
  assert.equal(root.properties.post.properties.content.type, "array");
  assert.equal(
    root.properties.post.properties.content.items.$ref,
    "#/$defs/__schema0",
  );
});
