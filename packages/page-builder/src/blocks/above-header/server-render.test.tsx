import { Reader } from "@hacado/builder/reader";
import { HeaderInternal } from "@hacado/page-builder-base/header/internal";
import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AboveHeaderPropsDefaults } from "./defaults";
import {
  ABOVE_HEADER_PLACEMENT,
  findAboveHeaderBlock,
  withoutAboveHeaderBlocks,
} from "./document";
import type { AboveHeaderReader as AboveHeaderReaderType } from "./reader";

test("above-header content is present before the header in server HTML", async () => {
  // The style barrel loads a browser-only color picker during direct Node imports.
  // Remove the temporary shim before rendering the component.
  (globalThis as any).window = {};
  let AboveHeaderReader: typeof AboveHeaderReaderType;
  try {
    ({ AboveHeaderReader } = await import("./reader"));
  } finally {
    delete (globalThis as any).window;
  }

  const block = {
    id: "announcement",
    type: "AboveHeader",
    metadata: { placement: ABOVE_HEADER_PLACEMENT },
    data: {
      style: {},
      props: {
        position: "static",
        content: { children: [{ id: "text", type: "Message", data: {} }] },
      },
    },
  };

  const document = { type: "PageLayout", data: { children: [block] } };
  assert.equal(findAboveHeaderBlock(document), block);
  assert.deepEqual(withoutAboveHeaderBlocks([block]), []);

  (globalThis as any).React = React;
  const html = renderToStaticMarkup(
    <HeaderInternal
      config={{ name: "Example", menu: [], allowContentAbove: true }}
      aboveHeaderContent={
        <Reader
          document={block}
          args={{}}
          blocks={
            {
              AboveHeader: { Reader: AboveHeaderReader },
              Message: { Reader: () => <span>Announcement</span> },
            } as any
          }
        />
      }
    >
      Navigation
    </HeaderInternal>,
  );

  delete (globalThis as any).React;

  assert.match(html, /Announcement/);
  assert.ok(html.indexOf("Announcement") < html.indexOf("<header"));
});

test("placement lookup uses metadata and ignores unmarked or nested blocks", () => {
  assert.equal(findAboveHeaderBlock(null), undefined);
  assert.equal(
    findAboveHeaderBlock({
      type: "PageLayout",
      data: { children: [{ type: "AboveHeader" }] },
    }),
    undefined,
  );

  assert.equal(
    findAboveHeaderBlock({
      type: "PageLayout",
      data: {
        children: [
          {
            type: "Container",
            data: {
              children: [
                {
                  type: "OtherBlock",
                  metadata: { placement: ABOVE_HEADER_PLACEMENT },
                },
              ],
            },
          },
        ],
      },
    }),
    undefined,
  );

  const other = {
    id: "other",
    type: "OtherBlock",
    data: {},
    metadata: { placement: ABOVE_HEADER_PLACEMENT },
  };

  assert.equal(findAboveHeaderBlock({ data: { children: [other] } }), other);
  assert.deepEqual(withoutAboveHeaderBlocks([other]), []);
});

test("default announcement uses editable inline text", () => {
  const defaults = AboveHeaderPropsDefaults();
  const children = defaults.props.content.children[0].data.props.children;
  assert.equal(children.length, 2);
  assert.equal(children[0].type, "Icon");
  assert.equal(children[0].data.props.icon, "megaphone");
  assert.equal(children[1].type, "InlineText");
  assert.match(children[1].data.props.text, /Announcement banner/);
});

test("fixed navigation starts below the server-rendered content before hydration", () => {
  (globalThis as any).React = React;
  const html = renderToStaticMarkup(
    <HeaderInternal
      config={{
        name: "Example",
        menu: [],
        position: "fixed",
        allowContentAbove: true,
      }}
      aboveHeaderContent={<span>Announcement</span>}
    >
      Navigation
    </HeaderInternal>,
  );

  delete (globalThis as any).React;

  assert.match(html, /position:absolute;top:auto/);
});
