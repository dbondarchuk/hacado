import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDemoImageLightboxes,
  cleanDemoDocument,
  countDemoBookingBlocks,
  demoTextValue,
  ensureDemoBookingBlock,
  fixDemoPrimaryTextColors,
} from "./demo-document";

test("generated pages use one lightbox per gallery or standalone non-hero image", () => {
  const image = (id: string, linkHref?: string) => ({
    id,
    type: "Image",
    data: { props: { src: `https://example.test/${id}.jpg`, linkHref } },
  });

  const document = {
    type: "PageLayout",
    data: {
      children: [
        {
          id: "hero",
          type: "GridContainer",
          data: {
            props: {
              children: [
                {
                  id: "heading",
                  type: "Heading",
                  data: { props: { level: "h1" } },
                },
                image("hero-image"),
              ],
            },
          },
        },
        {
          id: "gallery",
          type: "GridContainer",
          data: { props: { children: [image("one"), image("two")] } },
        },
        {
          id: "story",
          type: "Container",
          data: {
            props: {
              children: [
                { id: "text", type: "Text", data: { props: {} } },
                image("story-image"),
                image("linked", "/book"),
              ],
            },
          },
        },
        {
          id: "existing",
          type: "Lightbox",
          data: { props: { children: [image("inside")] } },
        },
        { id: "story-image-lightbox", type: "Text", data: { props: {} } },
      ],
    },
  };

  const original = structuredClone(document);
  const result = addDemoImageLightboxes(document, "home") as any;
  const [hero, gallery, story, existing] = result.data.children;
  assert.equal(hero.data.props.children[1].type, "Image");
  assert.equal(gallery.type, "Lightbox");
  assert.equal(
    gallery.data.props.children[0].data.props.children[0].type,
    "Image",
  );

  assert.equal(story.data.props.children[1].type, "Lightbox");
  assert.equal(story.data.props.children[1].id, "story-image-lightbox-1");
  assert.equal(story.data.props.children[2].type, "Image");
  assert.equal(existing.data.props.children[0].type, "Image");
  assert.deepEqual(document, original);
  assert.deepEqual(addDemoImageLightboxes(result, "home"), result);
  const booking = addDemoImageLightboxes(document, "booking") as any;
  assert.equal(
    booking.data.children[0].data.props.children[1].type,
    "Lightbox",
  );
});

test("uses primary foreground for default text inside primary sections", () => {
  const text = (id: string, style = {}) => ({
    id,
    type: "Text",
    data: { style, props: { value: id } },
  });

  const node = {
    id: "section",
    type: "Container",
    data: {
      style: { backgroundColor: [{ value: "var(--value-primary-color)" }] },
      props: {
        children: [
          text("default"),
          text("explicit", {
            color: [{ value: "var(--value-foreground-color)" }],
          }),
          text("custom", { color: [{ value: "#ff0000" }] }),
          {
            id: "nested",
            type: "Container",
            data: { props: { children: [text("nested-text")] } },
          },
          {
            id: "light",
            type: "Container",
            data: {
              style: {
                backgroundColor: [{ value: "var(--value-background-color)" }],
              },
              props: { children: [text("light-text")] },
            },
          },
          {
            id: "responsive",
            type: "Container",
            data: {
              style: {
                backgroundColor: [
                  { value: "var(--value-primary-color)" },
                  {
                    value: "var(--value-background-color)",
                    breakpoint: ["sm"],
                  },
                ],
              },
              props: { children: [text("responsive-text")] },
            },
          },
        ],
      },
    },
  };

  const original = structuredClone(node);
  const result = fixDemoPrimaryTextColors(node);
  const children = result.data.props.children as any[];
  const expected = [{ value: "var(--value-primary-foreground-color)" }];
  assert.deepEqual(children[0].data.style.color, expected);
  assert.deepEqual(children[1].data.style.color, expected);
  assert.equal(children[2].data.style.color[0].value, "#ff0000");
  assert.deepEqual(
    children[3].data.props.children[0].data.style.color,
    expected,
  );

  assert.equal(children[4].data.props.children[0].data.style.color, undefined);
  assert.equal(children[5].data.props.children[0].data.style.color, undefined);
  assert.deepEqual(node, original);
  assert.deepEqual(fixDemoPrimaryTextColors(result), result);
});

test("converts generated Plate lists to rich text blocks", () => {
  const result = demoTextValue([
    {
      type: "ul",
      children: [
        {
          type: "li",
          children: [
            { type: "lic", children: [{ text: "Bring a photo", bold: true }] },
          ],
        },
        {
          type: "li",
          children: [{ type: "lic", children: [{ text: "Arrive on time" }] }],
        },
      ],
    },
  ]);

  assert.deepEqual(result, [
    {
      type: "list",
      ordered: false,
      children: [
        {
          type: "listItem",
          children: [
            {
              type: "paragraph",
              content: [{ text: "Bring a photo", marks: { bold: true } }],
            },
          ],
        },
        {
          type: "listItem",
          children: [
            { type: "paragraph", content: [{ text: "Arrive on time" }] },
          ],
        },
      ],
    },
  ]);
});

test("wraps image-only galleries once while preserving other layouts and links", () => {
  const image = (id: string) => ({
    id,
    type: "Image",
    data: { props: { src: `https://example.test/${id}.jpg` } },
  });

  const gallery = {
    id: "grid",
    type: "GridContainer",
    data: { props: { children: [image("one"), image("two")] } },
  };

  const mixed = {
    id: "mixed",
    type: "GridContainer",
    data: {
      props: {
        children: [
          image("three"),
          { id: "copy", type: "Text", data: { props: { value: "Copy" } } },
        ],
      },
    },
  };

  const document = {
    type: "PageLayout",
    data: {
      children: [
        gallery,
        mixed,
        {
          id: "existing",
          type: "Lightbox",
          data: { props: { children: [gallery] } },
        },
        { id: "link", type: "Button", data: { props: { url: "/book" } } },
      ],
    },
  };

  const original = structuredClone(document);
  const clean = cleanDemoDocument(document, "/sample") as any;
  const [wrapped, untouched, existing, link] = clean.data.children;
  assert.equal(wrapped.type, "Lightbox");
  assert.equal(wrapped.data.props.children[0].id, "grid");
  assert.equal(untouched.type, "GridContainer");
  assert.equal(existing.data.props.children[0].type, "GridContainer");
  assert.equal(link.data.props.url, "/sample/book");
  assert.deepEqual(document, original);
});

test("preserves nested list content", () => {
  const result = demoTextValue([
    {
      type: "ol",
      children: [
        {
          type: "li",
          children: [
            {
              type: "lic",
              children: [
                { text: "First" },
                {
                  type: "ul",
                  children: [
                    {
                      type: "li",
                      children: [
                        { type: "lic", children: [{ text: "Nested" }] },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ]);

  assert.deepEqual(result, [
    {
      type: "list",
      ordered: true,
      children: [
        {
          type: "listItem",
          children: [
            { type: "paragraph", content: [{ text: "First" }] },
            {
              type: "list",
              ordered: false,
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
  ]);
});

test("converts Markdown text and localizes links in generated rich text", () => {
  const document = {
    id: "text",
    type: "Text",
    data: { props: { value: "**Hello** [book](/book)" } },
  };

  const result = cleanDemoDocument(document, "/sample") as any;
  assert.deepEqual(result.data.props.value, [
    {
      type: "paragraph",
      content: [
        { text: "Hello", marks: { bold: true } },
        { text: " " },
        { text: "book", url: "/sample/book" },
      ],
    },
  ]);
});

test("generation seeds a booking block and preserves its authored placement", () => {
  const page = {
    id: "root",
    type: "PageLayout",
    data: {
      children: [
        {
          id: "copy",
          type: "Text",
          data: { props: { value: "Introduction" } },
        },
      ],
    },
  };

  const ensured = ensureDemoBookingBlock(page);
  assert.equal(countDemoBookingBlocks(page), 0);
  assert.equal(countDemoBookingBlocks(ensured), 1);
  assert.equal(ensured.data.children[0].type, "BookingModern");
  const placed = {
    ...ensured,
    data: { ...ensured.data, children: [...ensured.data.children].reverse() },
  };

  assert.strictEqual(ensureDemoBookingBlock(placed), placed);
  const clean = cleanDemoDocument(placed, "") as any;
  assert.equal(clean.data.children[1].type, "BookingModern");
});
