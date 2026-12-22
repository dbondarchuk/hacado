import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isBoundToPendingScope,
  PENDING_SCOPES_ARG,
  templatePropsWithPending,
} from "../documents/helpers/template-props";

const pendingArgs = { [PENDING_SCOPES_ARG]: ["media"] };

describe("isBoundToPendingScope", () => {
  it("flags a block whose own props bind to a pending scope", () => {
    const data = { props: { src: "{{ media.url }}" } };

    assert.equal(isBoundToPendingScope(data, pendingArgs), true);
  });

  it("ignores unbound strings and other scopes", () => {
    const data = {
      props: { src: "/a.jpg", alt: "{{ socialmedia.alt }} {{ item.media }}" },
    };

    assert.equal(isBoundToPendingScope(data, pendingArgs), false);
  });

  it("ignores bindings that only appear inside child blocks", () => {
    const data = {
      props: {
        children: [
          {
            id: "child",
            type: "Media",
            data: { props: { src: "{{ media.url }}" } },
          },
        ],
      },
    };

    assert.equal(isBoundToPendingScope(data, pendingArgs), false);
  });

  it("is false when no scopes are pending", () => {
    const data = { props: { src: "{{ media.url }}" } };

    assert.equal(isBoundToPendingScope(data, {}), false);
  });
});

describe("templatePropsWithPending", () => {
  it("templates values and reports pending in one call", () => {
    const result = templatePropsWithPending(
      { props: { src: "{{ media.url }}" } },
      { ...pendingArgs, media: { url: "" } },
    );

    assert.equal(result.pending, true);
    assert.equal(result.props.props.src, "");
  });

  it("resolves variables in rich text and links without changing the stored value", () => {
    const data = {
      props: {
        value: [
          {
            type: "paragraph",
            content: [
              { text: "Hello {{customer.name}}", marks: { bold: true } },
              { text: "Book", url: "{{booking.url}}" },
              { text: "{{#services}}{{name}}, {{/services}}" },
            ],
          },
          { type: "image", src: "{{media.url}}", alt: "{{customer.name}}" },
        ],
      },
    };

    const result = templatePropsWithPending(data, {
      customer: { name: "Jane & Sam" },
      booking: { url: "/book" },
      services: [{ name: "Cut" }, { name: "Color" }],
      media: { url: "/photo.png" },
    });

    assert.deepEqual(result.props.props.value[0].content, [
      { text: "Hello Jane & Sam", marks: { bold: true } },
      { text: "Book", url: "/book" },
      { text: "Cut, Color, " },
    ]);

    assert.equal(result.props.props.value[1].src, "/photo.png");
    assert.equal(result.props.props.value[1].alt, "Jane & Sam");
    assert.equal(
      data.props.value[0].content?.[0].text,
      "Hello {{customer.name}}",
    );
  });
});
