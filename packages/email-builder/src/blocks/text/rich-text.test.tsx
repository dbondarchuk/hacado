import assert from "node:assert/strict";
import { test } from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup as renderReact } from "react-dom/server";
import { buildEmailContentBlock } from "../../static/content-blocks";
import { buildCustomerEmailTemplate } from "../../static/customer-email-template";
import { coerceEmailTextValue } from "./coerce-value";
import { emailMarkdownToRichText } from "./markdown";
import { EmailRichTextReader } from "./rich-text-reader";

test("reads old Plate text and renders email-safe rich text", () => {
  const value = coerceEmailTextValue([
    {
      type: "p",
      align: "center",
      children: [
        { text: "Hi ", bold: true },
        {
          type: "a",
          url: "https://example.com",
          children: [{ text: "there", italic: true }],
        },
      ],
    },
    {
      type: "code_block",
      lang: "js",
      children: [{ children: [{ text: "let x = 1" }] }],
    },
  ]);

  const html = renderReact(createElement(EmailRichTextReader, { value }));
  assert.match(html, /<strong>Hi <\/strong>/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.match(html, /<em>there<\/em>/);
  assert.match(html, /let x = 1/);
  assert.doesNotMatch(html, /<button|hsl\(var\(--|data-rte/);
  assert.deepEqual(
    coerceEmailTextValue([{ type: "p", children: [{ text: "**Bold**" }] }]),
    [{ type: "paragraph", content: [{ text: "Bold", marks: { bold: true } }] }],
  );
});

test("renders images, tables and theme colors without interactive controls", () => {
  const value = coerceEmailTextValue([
    {
      type: "paragraph",
      content: [
        { text: "Accent", marks: { color: "hsl(var(--value-primary-color))" } },
      ],
    },
    {
      type: "image",
      src: "https://example.com/photo.png",
      alt: "Photo",
      width: 240,
      caption: "Caption",
    },
    {
      type: "table",
      children: [
        {
          type: "tableRow",
          children: [
            {
              type: "tableCell",
              children: [{ type: "paragraph", content: [{ text: "Cell" }] }],
            },
          ],
        },
      ],
    },
  ]);

  const html = renderReact(
    createElement(EmailRichTextReader, {
      value,
      colors: { primary: "#123456" },
    }),
  );

  assert.match(html, /color:#123456/);
  assert.match(html, /<img[^>]+src="https:\/\/example\.com\/photo\.png"/);
  assert.match(html, /Caption/);
  assert.match(html, /<table/);
  assert.match(html, /Cell/);
  assert.doesNotMatch(html, /hsl\(var\(--|<button|<input/);
});

test("imports Markdown, embedded HTML and safe links", () => {
  const result = emailMarkdownToRichText(
    'Hello **world** <span style="color: red">red</span> <a href="https://example.com">link</a>',
  );

  const html = renderReact(
    createElement(EmailRichTextReader, { value: result }),
  );

  assert.match(html, /<strong>world<\/strong>/);
  assert.match(html, /color:red/);
  assert.match(html, /href="https:\/\/example\.com"/);
  const unsafe = emailMarkdownToRichText(
    '<p>Keep <a href="javascript:alert(1)">label</a><script>bad()</script></p>',
  );

  const safeHtml = renderReact(
    createElement(EmailRichTextReader, { value: unsafe }),
  );

  assert.match(safeHtml, /label/);
  assert.doesNotMatch(safeHtml, /javascript:|bad\(\)|<script/);
  const templateLink = emailMarkdownToRichText(
    "Hello <b>there</b> [Book]({{manageLink}})",
  );

  assert.equal(
    templateLink[0].content?.find((run) => run.text === "Book")?.url,
    "{{manageLink}}",
  );

  const styled = emailMarkdownToRichText(
    '<p style="text-align:center;color:#123456;font-size:18px">Styled</p>',
  );

  assert.equal(styled[0].align, "center");
  assert.equal(styled[0].content?.[0].marks?.color, "#123456");
  assert.equal(styled[0].content?.[0].marks?.fontSize, "18px");
});

test("email template creation preserves Markdown, links and Mustache variables", () => {
  const template = buildCustomerEmailTemplate({
    id: "test",
    name: "Test",
    subject: "Hi",
    content: [
      {
        type: "text",
        text: "Hello **{{fields.name}}**. [Book]({{manageLink}})",
      },
      { type: "businessFooter" },
    ],
  });

  const serialized = JSON.stringify(template.value);
  assert.match(serialized, /\{\{fields\.name\}\}/);
  assert.match(serialized, /\{\{manageLink\}\}/);
  assert.doesNotMatch(serialized, /"type":"p"/);
  const transformed = buildEmailContentBlock(
    { type: "text", text: "Hello {{name}}" },
    { transformText: () => "<p>Hello <strong>Jane</strong></p>" },
  );

  const value = (transformed.data as any).props.value;
  assert.deepEqual(value, [
    {
      type: "paragraph",
      content: [{ text: "Hello " }, { text: "Jane", marks: { bold: true } }],
    },
  ]);
});

test("renders stored email content with substituted variables and valid URLs", async () => {
  (globalThis as any).React = React;
  const { renderToStaticMarkup } = await import("../../static/static");
  const template = buildCustomerEmailTemplate({
    id: "mail",
    name: "Test",
    subject: "Hi",
    content: [
      {
        type: "text",
        text: "Hello **{{fields.name}}**. [Book]({{manageLink}})",
      },
      { type: "text", text: "{{#addons}}{{name}}, {{/addons}}" },
    ],
  });

  const html = await renderToStaticMarkup({
    document: template.value,
    args: {
      fields: { name: "Jane & Sam" },
      addons: [{ name: "Oil" }, { name: "Mask" }],
      manageLink: "https://example.com/book",
      websiteUrl: "https://example.com",
      config: { name: "Studio" },
      colors: {
        background: "#fff",
        card: "#fff",
        foreground: "#111",
        mutedForeground: "#666",
      },
    },
  });

  assert.match(html, /Jane &amp; Sam/);
  assert.match(html, /href="https:\/\/example\.com\/book"/);
  assert.doesNotMatch(html, /\{\{fields\.name\}\}/);
  assert.match(html, /Oil, Mask,/);
});
