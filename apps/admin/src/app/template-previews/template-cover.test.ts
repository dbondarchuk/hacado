import assert from "node:assert/strict";
import { test } from "node:test";
import { templateCover } from "./template-cover";

test("uses the first homepage image instead of a stale generic cover", () => {
  const page = [
    {
      type: "Container",
      data: {
        props: {
          children: [
            { type: "Heading", data: { props: {} } },
            { type: "Image", data: { props: { src: "/new-hero.jpg" } } },
            { type: "Image", data: { props: { src: "/later.jpg" } } },
          ],
        },
      },
    },
  ];

  assert.equal(templateCover(page, "/old.jpg"), "/new-hero.jpg");
});

test("uses background images and video posters, with a fallback", () => {
  const block = (style: unknown) => [
    { type: "Container", data: { style, props: {} } },
  ];

  assert.equal(
    templateCover(
      block({
        backgroundImage: [{ value: { type: "url", value: "/background.jpg" } }],
      }),
      "/fallback.jpg",
    ),
    "/background.jpg",
  );

  assert.equal(
    templateCover(
      block({ backgroundVideo: [{ value: { poster: "/poster.jpg" } }] }),
      "/fallback.jpg",
    ),
    "/poster.jpg",
  );

  assert.equal(templateCover(block({}), "/fallback.jpg"), "/fallback.jpg");
});
