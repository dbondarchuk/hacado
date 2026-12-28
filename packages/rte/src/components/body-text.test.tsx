import { NextIntlClientProvider } from "next-intl";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import uiMessages from "../../../i18n/src/locales/en/ui.generated.js";
import spanishUiMessages from "../../../i18n/src/locales/es/ui.generated.js";
import { codeLanguages, isCodeLanguageSupported } from "../lib/code-syntax";
import {
  monospaceFontFamily,
  normalizeFontFamily,
} from "../lib/text-format-styles";
import { blockView, BodyTextReader } from "./body-text-reader";

function renderToStaticMarkup(element: ReactNode) {
  return renderMarkup(
    createElement(NextIntlClientProvider, {
      locale: "en",
      timeZone: "UTC",
      messages: { ui: uiMessages },
      children: element,
    }),
  );
}

test("renders current content and rejects unsafe link targets", () => {
  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [
        { type: "heading", level: 2, content: [{ text: "Title" }] },
        {
          type: "paragraph",
          content: [{ text: "Unsafe", url: "javascript:alert(1)" }],
        },
        {
          type: "list",
          children: [
            {
              type: "listItem",
              children: [{ type: "paragraph", content: [{ text: "Item" }] }],
            },
          ],
        },
      ],
    }),
  );

  assert.match(html, /<h2/);
  assert.match(html, /<li/);
  assert.match(html, /Unsafe/);
  assert.doesNotMatch(html, /javascript:/);
});

test("renders nested lists and their marker styles", () => {
  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [
        {
          type: "list",
          ordered: true,
          listStyleType: "lower-roman",
          children: [
            {
              type: "listItem",
              children: [
                { type: "paragraph", content: [{ text: "First" }] },
                {
                  type: "list",
                  ordered: false,
                  listStyleType: "circle",
                  children: [
                    {
                      type: "listItem",
                      children: [
                        { type: "paragraph", content: [{ text: "Nested" }] },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    }),
  );

  assert.match(html, /list-style-type:lower-roman/);
  assert.match(html, /list-style-type:circle/);
  assert.match(html, /Nested/);
});

test("does not add paragraph indentation after list markers", () => {
  const value = [
    { type: "paragraph", indent: 1, content: [{ text: "Outside" }] },
    {
      type: "list",
      indent: 1,
      children: [
        {
          type: "listItem",
          children: [
            { type: "paragraph", indent: 1, content: [{ text: "Item" }] },
          ],
        },
      ],
    },
  ];

  for (const appearance of [undefined, "article", "email"] as const) {
    const html = renderToStaticMarkup(
      createElement(BodyTextReader, { value, appearance }),
    );

    assert.match(html, /<p[^>]*margin-left:1\.5em[^>]*>.*Outside/);
    assert.match(html, /<ul[^>]*margin-left:1\.5em/);
    assert.doesNotMatch(html, /<li[^>]*><p[^>]*margin-left:1\.5em/);
  }

  const editable = renderToStaticMarkup(
    blockView(value[1] as any, 0, true, false, "article"),
  );

  assert.doesNotMatch(editable, /<li[^>]*><p[^>]*margin-left:1\.5em/);
});

test("renders existing inline letter spacing values", () => {
  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      inline: true,
      value: [
        {
          type: "paragraph",
          content: [
            { text: "Text", marks: { letterSpacing: "wide", fontSize: 18 } },
          ],
        },
      ],
    }),
  );

  assert.match(html, /letter-spacing:0.05em/);
  assert.match(html, /font-size:18px/);
});

test("renders inline code with inline styles and nested marks", () => {
  const value = [
    {
      type: "paragraph" as const,
      content: [
        { text: "Code", marks: { code: true, bold: true, fontSize: 20 } },
      ],
    },
  ];

  const html = renderToStaticMarkup(createElement(BodyTextReader, { value }));
  assert.match(
    html,
    /<code[^>]*data-rte-inline-code="true"[^>]*style="[^"]*font-family:[^"]*monospace/,
  );

  assert.match(html, /<code[^>]*><strong>Code<\/strong><\/code>/);
  assert.doesNotMatch(html, /class="/);
  assert.match(html, /font-family:ui-monospace, monospace/);
  assert.equal(monospaceFontFamily, "ui-monospace, monospace");
  assert.equal(
    normalizeFontFamily(
      '"Nimbus Mono PS", "Courier New", "Cutive Mono", monospace',
    ),
    normalizeFontFamily(monospaceFontFamily),
  );
});

test("renders an explicitly selected font on inline code", () => {
  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [
        {
          type: "paragraph",
          content: [
            {
              text: "Code",
              marks: { code: true, fontFamily: "Roboto, sans-serif" },
            },
          ],
        },
      ],
    }),
  );

  assert.match(html, /<code[^>]*style="[^"]*font-family:Roboto, sans-serif/);
});

test("renders text block formatting without utility classes", () => {
  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [
        { type: "heading", level: 2, content: [{ text: "Heading" }] },
        {
          type: "quote",
          children: [{ type: "paragraph", content: [{ text: "Quote" }] }],
        },
        {
          type: "list",
          children: [
            {
              type: "listItem",
              children: [{ type: "paragraph", content: [{ text: "Item" }] }],
            },
          ],
        },
      ],
    }),
  );

  assert.doesNotMatch(html, /class="/);
  assert.match(html, /font-weight:600/);
  assert.match(html, /border-left:4px solid/);
  assert.match(html, /list-style-type:disc/);
});

test("renders each heading level with its default typography", () => {
  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [1, 2, 3, 4, 5, 6].map((level) => ({
        type: "heading",
        level,
        content: [{ text: `Heading ${level}` }],
      })),
    }),
  );

  const sizes = [
    "2.25rem",
    "1.5rem",
    "1.25rem",
    "1.125rem",
    "1.125rem",
    "1rem",
  ];

  for (const level of [1, 2, 3, 4, 5, 6]) {
    assert.match(
      html,
      new RegExp(
        `<h${level}[^>]*font-size:${sizes[level - 1]}[^>]*>.*Heading ${level}.*</h${level}>`,
      ),
    );
  }

  assert.match(html, /<h1[^>]*font-weight:700/);
});

test("renders code blocks with syntax highlighting and safe literal text", () => {
  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [
        {
          type: "code",
          language: "javascript",
          content: [{ text: "const x = '<script>';\n" }],
        },
      ],
    }),
  );

  assert.match(html, /data-code-language="javascript"/);
  assert.match(html, /data-rte-syntax-token="keyword"/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test("localizes the code block language and copy action", () => {
  const html = renderMarkup(
    createElement(NextIntlClientProvider, {
      locale: "es",
      timeZone: "UTC",
      messages: { ui: spanishUiMessages },
      children: createElement(BodyTextReader, {
        value: [{ type: "code", content: [{ text: "Hola" }] }],
      }),
    }),
  );

  assert.match(html, /Texto sin formato/);
  assert.match(html, /aria-label="Copiar código"/);
});

test("keeps editable code visible before its highlighting overlay is mounted", () => {
  const html = renderToStaticMarkup(
    createElement(
      "div",
      null,
      blockView(
        {
          type: "code",
          language: "javascript",
          content: [{ text: "const x = 1;" }],
        },
        0,
        true,
      ),
    ),
  );

  assert.match(html, /const x = 1/);
  assert.doesNotMatch(html, /color:transparent/);
});

test("renders unknown and unspecified code languages as plain text", () => {
  for (const language of [
    undefined,
    "unrecognized",
    "plaintext",
    "plain",
    "text",
  ]) {
    const html = renderToStaticMarkup(
      createElement(BodyTextReader, {
        value: [
          { type: "code", language, content: [{ text: "const value = 1" }] },
        ],
      }),
    );

    assert.match(html, /const value = 1/);
    assert.doesNotMatch(html, /data-rte-syntax-token/);
  }
});

test("registers each selectable code language and common legacy aliases", () => {
  for (const language of [
    ...codeLanguages,
    "js",
    "ts",
    "html",
    "sh",
    "py",
    "c++",
    "c#",
    "yml",
    "make",
    "mk",
    "docker",
    "f#",
    "fs",
    "ps1",
    "md",
    "rb",
    "kt",
  ]) {
    assert.ok(isCodeLanguageSupported(language), language);
  }
});

test("highlights different language grammars", () => {
  for (const [language, text] of [
    ["typescript", "interface User { name: string }"],
    ["jsx", "const view = <div>Hello</div>"],
    ["python", "def greet(name):\n    return name"],
    ["markup", '<main class="content">Hello</main>'],
    ["powershell", 'Write-Host "Hello"'],
    ["make", "all:\n\t@echo hello"],
    ["dockerfile", "FROM node:20\nRUN npm install"],
    ["dart", "class User { final String name; }"],
    ["fsharp", "let greet name = printfn name"],
    ["gradle", "plugins { id 'java' }"],
    ["groovy", "def greet(name) { return name }"],
    ["kotlin", "fun greet(name: String) = name"],
    ["scala", "object Main { def greet = 1 }"],
    ["php", "<?php echo 'hello'; ?>"],
    ["scss", "$primary: red; .item { color: $primary; }"],
    ["swift", "func greet(name: String) -> String { return name }"],
    ["ruby", "def greet(name)\n  puts name\nend"],
    ["markdown", "# Heading\n**bold**"],
    ["lua", "local function greet(name) return name end"],
  ]) {
    const html = renderToStaticMarkup(
      createElement(BodyTextReader, {
        value: [{ type: "code", language, content: [{ text }] }],
      }),
    );

    assert.match(html, /data-rte-syntax-token=/, language);
  }
});

test("renders image URLs, dimensions and escaped captions, but not unsafe images", () => {
  const value = [
    {
      type: "image",
      src: "/assets/photo.png",
      width: 320,
      align: "right",
      alt: "A photo",
      caption: "Caption <safe>",
    },
    { type: "image", src: "javascript:alert(1)" },
  ];

  const html = renderToStaticMarkup(createElement(BodyTextReader, { value }));
  assert.match(html, /src="\/assets\/photo.png"/);
  assert.match(html, /width:320px/);
  assert.match(html, /margin:0 0 0 auto/);
  assert.match(html, /alt="A photo"/);
  assert.match(html, /Caption &lt;safe&gt;/);
  assert.doesNotMatch(html, /javascript:/);
  const inline = renderToStaticMarkup(
    createElement(BodyTextReader, { value, inline: true }),
  );

  assert.doesNotMatch(inline, /<img/);
});

test("renders tables with semantic cells and dimensions", () => {
  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [
        {
          type: "table",
          colSizes: [150, 200],
          children: [
            {
              type: "tableRow",
              size: 35,
              children: [
                {
                  type: "tableCell",
                  header: true,
                  colSpan: 2,
                  background: "#eee",
                  children: [
                    { type: "paragraph", content: [{ text: "Header" }] },
                  ],
                },
              ],
            },
          ],
        },
      ],
    }),
  );

  assert.match(html, /data-rte-table-wrapper="true"/);
  assert.match(html, /overflow-x:auto/);
  assert.match(html, /width:max-content/);
  assert.match(html, /<table/);
  assert.match(html, /<colgroup>/);
  assert.match(html, /width:150px/);
  assert.match(html, /<th colspan="2"/i);
  assert.match(html, /Header/);
});

test("renders table alignment while preserving legacy table margins", () => {
  const defaultTable = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [{ type: "table", children: [] }],
    }),
  );

  assert.match(defaultTable, /data-rte-table-align="center"/);
  assert.match(defaultTable, /margin-left:auto;margin-right:auto/);

  for (const [align, margins] of [
    ["left", /margin-left:0;margin-right:auto/],
    ["center", /margin-left:auto;margin-right:auto/],
    ["right", /margin-left:auto;margin-right:0/],
  ] as const) {
    const html = renderToStaticMarkup(
      createElement(BodyTextReader, {
        value: [{ type: "table", align, children: [] }],
      }),
    );

    assert.match(html, new RegExp(`data-rte-table-align="${align}"`));
    assert.match(html, margins);
  }

  const legacy = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [{ type: "table", marginLeft: 24, children: [] }],
    }),
  );

  assert.match(legacy, /margin-left:24px/);
});

test("renders rich blocks inside a table cell", () => {
  const value = [
    {
      type: "table",
      children: [
        {
          type: "tableRow",
          children: [
            {
              type: "tableCell",
              children: [
                {
                  type: "heading",
                  level: 2,
                  content: [{ text: "Cell heading" }],
                },
                { type: "paragraph", content: [{ text: "First paragraph" }] },
                { type: "paragraph", content: [{ text: "Second paragraph" }] },
                {
                  type: "list",
                  children: [
                    {
                      type: "listItem",
                      children: [
                        { type: "paragraph", content: [{ text: "List item" }] },
                      ],
                    },
                  ],
                },
                {
                  type: "quote",
                  children: [
                    { type: "paragraph", content: [{ text: "Quote" }] },
                  ],
                },
                {
                  type: "image",
                  src: "/assets/cell.png",
                  caption: "Cell image",
                },
              ],
            },
          ],
        },
      ],
    },
  ];

  const html = renderToStaticMarkup(createElement(BodyTextReader, { value }));
  assert.match(html, /<td[^>]*>.*<h2[^>]*>.*Cell heading/);
  assert.match(html, /First paragraph.*Second paragraph/);
  assert.match(html, /<ul[^>]*>.*List item/);
  assert.match(html, /<blockquote[^>]*>.*Quote/);
  assert.match(html, /<figure[^>]*>.*src="\/assets\/cell.png"/);
  assert.match(html, /Cell image/);
});

test("keeps empty cell paragraphs and headings editable", () => {
  for (const block of [
    { type: "paragraph" as const, content: [{ text: "" }] },
    { type: "heading" as const, level: 2, content: [{ text: "" }] },
  ]) {
    const html = renderToStaticMarkup(blockView(block, 0, true));
    assert.match(html, /<br data-rte-empty-line="true"/);
  }
});

test("keeps table-cell code controls within narrow cells", () => {
  const code = {
    type: "code" as const,
    language: "javascript",
    content: [{ text: "const x = 1;" }],
  };

  const value = [
    {
      type: "table",
      children: [
        {
          type: "tableRow",
          children: [
            {
              type: "tableCell",
              children: [{ type: "quote", children: [code] }],
            },
          ],
        },
      ],
    },
  ];

  const html = renderToStaticMarkup(createElement(BodyTextReader, { value }));
  assert.match(html, /<pre[^>]*min-width:8rem/);
  assert.match(html, /JavaScript/);
  const editable = renderToStaticMarkup(
    blockView(
      {
        type: "table",
        children: [
          {
            type: "tableRow",
            children: [{ type: "tableCell", children: [code] }],
          },
        ],
      },
      0,
      true,
    ),
  );

  assert.match(editable, /data-rte-code-cell-min-width="true"/);
  assert.match(editable, /min-width:8rem/);
  const outside = renderToStaticMarkup(blockView(code, 0, true));
  assert.doesNotMatch(outside, /min-width:8rem/);
});

test("renders paragraph line height and combined typing styles", () => {
  const value = [
    {
      type: "paragraph",
      lineHeight: "1.75",
      content: [
        { text: "before " },
        {
          text: "typed",
          marks: { letterSpacing: "0.05em", textTransform: "uppercase" },
        },
      ],
    },
  ];

  const html = renderToStaticMarkup(createElement(BodyTextReader, { value }));
  assert.match(html, /<p style="line-height:1\.75"/);
  assert.match(html, /letter-spacing:0\.05em/);
  assert.match(html, /text-transform:uppercase/);
  assert.match(html, />typed<\/span>/);
});

test("provides an editable caret in empty code blocks", () => {
  const html = renderToStaticMarkup(
    blockView(
      { type: "code", language: "javascript", content: [{ text: "" }] },
      0,
      true,
    ),
  );

  assert.match(html, /<code[^>]*><br data-rte-code-sentinel="true"\s*\/>/);
});

test("renders linked images with safe URLs", () => {
  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value: [
        {
          type: "image",
          src: "/image.png",
          alt: "Alt",
          title: "Image title",
          linkUrl: "/page",
          linkTitle: "Link title",
          linkNewTab: true,
        },
      ],
    }),
  );

  assert.match(
    html,
    /<a href="\/page" title="Link title" target="_blank" rel="noopener noreferrer">/,
  );

  assert.match(html, /<img src="\/image\.png" alt="Alt" title="Image title"/);
});

test("article appearance gives the editor and reader matching legacy typography", () => {
  const blocks = [
    { type: "heading" as const, level: 2, content: [{ text: "Heading" }] },
    {
      type: "paragraph" as const,
      indent: 2,
      content: [{ text: "Link", url: "/page" }],
    },
    {
      type: "quote" as const,
      children: [{ type: "paragraph" as const, content: [{ text: "Quote" }] }],
    },
  ];

  const reader = renderToStaticMarkup(
    createElement(BodyTextReader, { value: blocks, appearance: "article" }),
  );

  const editor = blocks
    .map((block, index) =>
      renderToStaticMarkup(blockView(block, index, true, false, "article")),
    )
    .join("");

  for (const html of [reader, editor]) {
    assert.match(html, /margin-top:1\.4em/);
    assert.match(html, /margin-bottom:0\.25rem/);
    assert.match(html, /line-height:1\.5/);
    assert.match(html, /padding:0\.25rem 0/);
    assert.match(html, /margin-left:3em/);
    assert.match(html, /border-left-width:2px/);
    assert.match(html, /padding-left:1\.5rem/);
    assert.match(html, /data-rte-default-link-style="true"/);
  }

  const explicitLineHeight = renderToStaticMarkup(
    blockView(
      {
        type: "heading",
        level: 2,
        lineHeight: 2,
        content: [{ text: "Title" }],
      },
      0,
      false,
      false,
      "article",
    ),
  );

  assert.match(explicitLineHeight, /line-height:2/);
  assert.doesNotMatch(explicitLineHeight, /data-rte-default-line-height/);
});

test("read-only images provide zoom without changing linked-image navigation", () => {
  const value = [
    {
      type: "image",
      src: "/assets/public/photo.png",
      alt: "Photo",
      width: 320,
    },
    {
      type: "image",
      src: "/assets/public/linked.png",
      alt: "Linked",
      linkUrl: "/page",
      linkNewTab: true,
    },
  ];

  const html = renderToStaticMarkup(createElement(BodyTextReader, { value }));
  assert.equal((html.match(/aria-label="Zoom in"/g) ?? []).length, 2);
  assert.match(html, /srcSet="[^"]*size=thumb/);
  assert.match(html, /sizes="\(max-width: 768px\) 100vw, 320px"/);
  assert.match(
    html,
    /href="\/page"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/,
  );

  const preview = renderToStaticMarkup(
    createElement(BodyTextReader, { value, imageZoom: false }),
  );

  assert.doesNotMatch(preview, /<button/);
  assert.match(preview, /href="\/page"/);
  const editable = renderToStaticMarkup(blockView(value[0] as any, 0, true));
  assert.doesNotMatch(editable, /<button/);
});

test("email appearance applies shared typography without changing indentation", () => {
  const paragraph = renderToStaticMarkup(
    blockView(
      { type: "paragraph", indent: 2, content: [{ text: "Text" }] },
      0,
      true,
      false,
      "email",
    ),
  );

  assert.match(paragraph, /margin-top:0/);
  assert.match(paragraph, /margin-bottom:1em/);
  assert.match(paragraph, /margin-left:3em/);
  const heading = renderToStaticMarkup(
    blockView(
      { type: "heading", level: 2, content: [{ text: "Heading" }] },
      0,
      true,
      false,
      "email",
    ),
  );

  assert.match(heading, /font-size:1\.5rem/);
  assert.match(heading, /font-weight:600/);
  assert.match(heading, /line-height:1\.25/);
  const quote = renderToStaticMarkup(
    blockView(
      {
        type: "quote",
        children: [{ type: "paragraph", content: [{ text: "Quote" }] }],
      },
      0,
      true,
      false,
      "email",
    ),
  );

  assert.match(quote, /border-left:4px solid #d1d5db/);
  assert.match(quote, /padding-left:16px/);
  const code = renderToStaticMarkup(
    blockView(
      { type: "paragraph", content: [{ text: "code", marks: { code: true } }] },
      0,
      true,
      false,
      "email",
    ),
  );

  assert.match(code, /font-family:monospace/);
  assert.match(code, /background-color:#f3f4f6/);
  assert.match(code, /padding:2px 4px/);
});

test("email reader uses safe styles and never emits interactive web controls", () => {
  const value = [
    {
      type: "paragraph",
      content: [
        { text: "Brand", marks: { color: "hsl(var(--value-primary-color))" } },
      ],
    },
    {
      type: "image",
      src: "https://example.com/photo.png",
      alt: "Photo",
      caption: "Caption",
    },
    {
      type: "code",
      language: "typescript",
      content: [{ text: "const value = 1" }],
    },
    {
      type: "table",
      children: [
        {
          type: "tableRow",
          children: [
            {
              type: "tableCell",
              background: "hsl(0 100% 50%)",
              children: [{ type: "paragraph", content: [{ text: "Cell" }] }],
            },
          ],
        },
      ],
    },
  ];

  const html = renderToStaticMarkup(
    createElement(BodyTextReader, {
      value,
      appearance: "email",
      colors: { primary: "#123456" },
    }),
  );

  assert.match(html, /color:#123456/);
  assert.match(html, /background:#FF0000/);
  assert.match(html, /<img[^>]+src="https:\/\/example\.com\/photo\.png"/);
  assert.match(html, /<table/);
  assert.match(html, /const value = 1/);
  assert.doesNotMatch(html, /<button|<input|data-rte|\b(?:var|hsla?)\s*\(/i);
});
