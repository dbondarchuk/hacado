import assert from "node:assert/strict";
import { test } from "node:test";
import { collectPreviewStyles } from "./preview-styles";

function styleElement(text: string, rules?: string[]) {
  return {
    tagName: "STYLE",
    disabled: false,
    textContent: text,
    sheet: rules ? { cssRules: rules.map((cssText) => ({ cssText })) } : null,
    cloneNode() {
      return {
        textContent: "",
        get outerHTML() {
          return `<style>${this.textContent}</style>`;
        },
      };
    },
  };
}

test("inlines same-origin stylesheets and preserves other styles", async () => {
  const link = {
    tagName: "LINK",
    disabled: false,
    href: "https://admin.example/_next/static/page.css",
    sheet: {
      cssRules: [
        { cssText: '.grid { display: grid; background: url("./image.png"); }' },
      ],
    },
    cloneNode() {
      return {
        href: "",
        get outerHTML() {
          return `<link rel="stylesheet" href="${this.href}">`;
        },
      };
    },
  };

  const document = {
    baseURI: "https://admin.example/dashboard",
    location: { origin: "https://admin.example" },
    querySelectorAll: () => [
      link,
      styleElement("", [".flex { display: flex; }"]),
    ],
    adoptedStyleSheets: [
      { cssRules: [{ cssText: ".p-4 { padding: 1rem; }" }] },
    ],
    createElement: () => styleElement("").cloneNode(),
  } as unknown as Document;

  const result = await collectPreviewStyles(document);
  assert.match(result, /\.grid \{ display: grid;/);
  assert.match(result, /https:\/\/admin\.example\/_next\/static\/image\.png/);
  assert.doesNotMatch(result, /<link/);
  assert.match(result, /\.flex \{ display: flex; \}/);
  assert.match(result, /\.p-4 \{ padding: 1rem; \}/);
});

test("preserves style text when CSS rules are not exposed", async () => {
  const document = {
    querySelectorAll: () => [styleElement(".grid { display: grid; }")],
    adoptedStyleSheets: [],
  } as unknown as Document;

  assert.match(
    await collectPreviewStyles(document),
    /\.grid \{ display: grid; \}/,
  );
});

test("fetches an unloaded same-origin stylesheet in the parent context", async (context) => {
  const link = {
    tagName: "LINK",
    disabled: false,
    href: "https://admin.example/_next/static/page.css",
    sheet: null,
  };

  const document = {
    baseURI: "https://admin.example/dashboard",
    location: { origin: "https://admin.example" },
    querySelectorAll: () => [link],
    adoptedStyleSheets: [],
    createElement: () => styleElement("").cloneNode(),
  } as unknown as Document;

  context.mock.method(
    globalThis,
    "fetch",
    async () => new Response(".flex { display: flex; }"),
  );

  assert.match(
    await collectPreviewStyles(document),
    /\.flex \{ display: flex; \}/,
  );
});

test("keeps cross-origin stylesheets as links", async () => {
  const document = {
    baseURI: "https://admin.example/dashboard",
    location: { origin: "https://admin.example" },
    querySelectorAll: () => [
      {
        tagName: "LINK",
        disabled: false,
        href: "https://fonts.example/fonts.css",
        cloneNode: () => ({
          href: "",
          get outerHTML() {
            return `<link href="${this.href}">`;
          },
        }),
      },
    ],
    adoptedStyleSheets: [],
  } as unknown as Document;

  assert.match(
    await collectPreviewStyles(document),
    /<link href="https:\/\/fonts\.example\/fonts\.css">/,
  );
});
