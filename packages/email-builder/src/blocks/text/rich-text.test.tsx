import { BodyTextReader } from "@hacado/rte/body-reader";
import {
  emailColor,
  emailFontFamily,
  emailStyleValue,
} from "@hacado/rte/email-style";
import assert from "node:assert/strict";
import { test } from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup as renderReact } from "react-dom/server";
import { buildEmailContentBlock } from "../../static/content-blocks";
import { buildCustomerEmailTemplate } from "../../static/customer-email-template";
import { coerceEmailTextValue } from "./coerce-value";
import { emailMarkdownToRichText } from "./markdown";
import { TextReader } from "./reader";

import { getStyles } from "./styles";

test("renders current rich text with email-safe formatting", () => {
  const value = coerceEmailTextValue([
    {
      type: "paragraph",
      align: "center",
      content: [
        { text: "Hi ", marks: { bold: true } },
        { text: "there", marks: { italic: true }, url: "https://example.com" },
      ],
    },
    { type: "code", language: "js", content: [{ text: "let x = 1" }] },
  ]);

  const html = renderReact(
    createElement(BodyTextReader, { appearance: "email", value }),
  );

  assert.match(html, /<strong>Hi <\/strong>/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.match(html, /<em>there<\/em>/);
  assert.match(html, /let x = 1/);
  assert.doesNotMatch(html, /<button|hsl\(var\(--|data-rte/);
  assert.deepEqual(
    coerceEmailTextValue([{ type: "p", children: [{ text: "old" }] }]),
    [{ type: "paragraph", content: [{ text: "" }] }],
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
    createElement(BodyTextReader, {
      appearance: "email",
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
    createElement(BodyTextReader, { appearance: "email", value: result }),
  );

  assert.match(html, /<strong>world<\/strong>/);
  assert.match(html, /color:red/);
  assert.match(html, /href="https:\/\/example\.com"/);
  const unsafe = emailMarkdownToRichText(
    '<p>Keep <a href="javascript:alert(1)">label</a><script>bad()</script></p>',
  );

  const safeHtml = renderReact(
    createElement(BodyTextReader, { appearance: "email", value: unsafe }),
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
  assert.match(html, /\u00a9 \d{4}/);
  assert.match(html, /href="https:\/\/example\.com\/book"/);
  assert.doesNotMatch(html, /\{\{fields\.name\}\}/);
  assert.match(html, /Oil, Mask,/);
});

test("built-in user emails render the copyright symbol", async () => {
  (globalThis as any).React = React;
  const { renderUserEmailTemplate } = await import(
    "../../static/user-email-template"
  );

  const html = await renderUserEmailTemplate({ previewText: "", content: [] });

  assert.match(html, /\u00a9 \d{4}/);
});

test("resolves email colors and safe CSS fallbacks", () => {
  const colors = { primary: "#123456", secondary: "hsl(120, 100%, 25%)" };
  assert.equal(
    emailColor("hsl(var(--value-primary-color))", colors),
    "#123456",
  );

  assert.equal(emailColor("var(--value-secondary-color)", colors), "#008000");
  assert.equal(emailColor("hsl(0 100% 50%)", colors), "#FF0000");
  assert.equal(emailColor("HSL(0, 100%, 50%)", colors), "#FF0000");
  assert.equal(
    emailColor("hsl(0 100% 50% / 50%)", colors),
    "rgba(255, 0, 0, 0.5)",
  );

  assert.equal(
    emailColor("hsla(120, 100%, 50%, 0.25)", colors),
    "rgba(0, 255, 0, 0.25)",
  );

  assert.equal(
    emailColor("hsl(var(--primary) / 50%)", colors),
    "rgba(18, 52, 86, 0.5)",
  );

  assert.equal(
    emailColor("var(--missing, hsl(240 100% 50%))", colors),
    "#0000FF",
  );

  assert.equal(emailColor("var(--missing, var(--primary))", colors), "#123456");
  assert.equal(emailColor("var(--missing)", colors), undefined);
  assert.equal(emailColor("var(--constructor)", {}), undefined);
  assert.equal(emailColor(42, colors), undefined);
  assert.equal(
    emailColor("hsla(var(--primary), 0.5)", colors),
    "rgba(18, 52, 86, 0.5)",
  );

  assert.equal(
    emailColor("hsl(var(--primary))", { primary: "var(--bad)" }),
    "#0F172A",
  );

  assert.equal(
    emailColor("rgb(from hsl(0 100% 50%) r g b)", colors),
    undefined,
  );

  assert.equal(emailStyleValue("var(--size, 18px)"), "18px");
  assert.equal(emailStyleValue("var(--unknown)"), undefined);
  assert.equal(
    emailFontFamily("var(--font), Arial, sans-serif"),
    "Arial, sans-serif",
  );

  assert.equal(
    emailFontFamily("var(--font, Helvetica), sans-serif"),
    "Helvetica, sans-serif",
  );

  assert.equal(
    emailFontFamily('"Family,Name", sans-serif'),
    '"Family,Name", sans-serif',
  );
});

test("renders block, inline, and table styles without browser color functions or variables", () => {
  const style = {
    color: "var(--value-primary-color)",
    backgroundColor: "hsl(0 100% 50%)",
    fontSize: "var(--size, 18px)",
  } as any;

  const value = [
    {
      type: "paragraph",
      lineHeight: "var(--line-height, 1.8)",
      content: [
        {
          text: "Theme",
          marks: {
            color: "hsl(var(--value-primary-color))",
            backgroundColor: "hsla(120, 100%, 50%, 0.25)",
            fontFamily: "var(--font), Arial, sans-serif",
            fontSize: "var(--missing)",
            fontWeight: "var(--weight, 700)",
            letterSpacing: "var(--spacing)",
          },
        },
      ],
    },
    {
      type: "table",
      children: [
        {
          type: "tableRow",
          size: "var(--height)",
          children: [
            {
              type: "tableCell",
              background: "var(--value-primary-color)",
              borders: {
                top: { size: 2, style: "solid", color: "hsl(240 100% 50%)" },
                bottom: { size: 1, color: "var(--missing)" },
              },
              children: [{ type: "paragraph", content: [{ text: "Cell" }] }],
            },
          ],
        },
      ],
    },
    {
      type: "image",
      src: "https://example.com/photo.png",
      width: "var(--width)",
    },
  ];

  const html = renderReact(
    createElement(TextReader, {
      style,
      props: { value },
      args: { colors: { primary: "#123456" } },
    } as any),
  );

  assert.match(html, /color:#123456/);
  assert.match(html, /background-color:#FF0000/);
  assert.match(html, /background-color:rgba\(0, 255, 0, 0\.25\)/);
  assert.match(html, /font-family:Arial, sans-serif/);
  assert.match(html, /font-size:18px/);
  assert.match(html, /font-weight:700/);
  assert.match(html, /line-height:1\.8/);
  assert.match(html, /2px solid #0000FF/);
  assert.match(html, /1px solid #d1d5db/);
  assert.doesNotMatch(html, /\b(?:var|hsla?)\s*\(/i);
  assert.equal(getStyles({ style }).color, "var(--value-primary-color)");
});

test("final email HTML resolves text-block browser-only CSS", async () => {
  (globalThis as any).React = React;
  const { renderToStaticMarkup } = await import("../../static/static");
  const template = buildCustomerEmailTemplate({
    id: "styles",
    name: "Styles",
    subject: "Styles",
    content: [{ type: "text", text: "Example" }],
  });

  const updateText = (node: unknown): boolean => {
    if (!node || typeof node !== "object") return false;

    const block = node as any;
    if (block.type === "Text") {
      block.data.style = {
        ...block.data.style,
        color: "hsl(var(--value-primary-color))",
        backgroundColor: "hsl(0, 100%, 50%)",
      };

      block.data.props.value = [
        {
          type: "paragraph",
          lineHeight: "var(--missing)",
          content: [
            {
              text: "Accent",
              marks: { color: "hsl(var(--value-primary-color))" },
            },
            {
              text: " Red",
              marks: { color: "hsl(0, 100%, 50%)", fontSize: "var(--size)" },
            },
          ],
        },
      ];

      return true;
    }

    return Object.values(block).some(updateText);
  };

  assert.equal(updateText(template.value), true);
  const html = await renderToStaticMarkup({
    document: template.value,
    args: {
      colors: {
        primary: "#123456",
        background: "#fff",
        card: "#fff",
        foreground: "#111",
        mutedForeground: "#666",
      },
      config: { name: "Studio" },
    },
  });

  assert.match(html, /color:\s*#123456/i);
  assert.match(html, /background-color:\s*#ff0000/i);
  assert.match(html, /Accent/);
  assert.doesNotMatch(html, /\b(?:var|hsla?)\s*\(/i);
});

test("email text uses the same paragraph, heading, quote and inline-code defaults as the editor", () => {
  const value = [
    { type: "paragraph", indent: 2, content: [{ text: "Text" }] },
    { type: "heading", level: 2, content: [{ text: "Heading" }] },
    {
      type: "quote",
      children: [{ type: "paragraph", content: [{ text: "Quote" }] }],
    },
    { type: "paragraph", content: [{ text: "code", marks: { code: true } }] },
  ] as any;

  const html = renderReact(
    createElement(BodyTextReader, { appearance: "email", value }),
  );

  assert.match(html, /margin-bottom:1em/);
  assert.match(html, /margin-left:3em/);
  assert.match(html, /font-size:1\.5rem/);
  assert.match(html, /font-weight:600/);
  assert.match(html, /line-height:1\.25/);
  assert.match(html, /border-left:4px solid #d1d5db/);
  assert.match(html, /padding-left:16px/);
  assert.match(html, /font-family:monospace/);
  assert.match(html, /background-color:#f3f4f6/);
  assert.match(html, /padding:2px 4px/);
});
