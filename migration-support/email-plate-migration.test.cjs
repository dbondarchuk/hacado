const assert = require("node:assert/strict");
const test = require("node:test");
const migration = require("../migrations/20261223140000-migrate_email_plate_text.js");

function database(templates, conflict = false) {
  return {
    collection(name) {
      assert.equal(name, "templates");
      return {
        find() {
          return (async function* () {
            for (const item of templates)
              if (
                item.type === "email" &&
                "value" in item &&
                !("legacyPlateEmailValue" in item)
              )
                yield structuredClone(item);
          })();
        },
        async updateOne(filter, update) {
          const item = templates.find((entry) => entry._id === filter._id);
          if (
            conflict ||
            item.type !== filter.type ||
            JSON.stringify(item.value) !== JSON.stringify(filter.value) ||
            "legacyPlateEmailValue" in item
          )
            return { matchedCount: 0, modifiedCount: 0 };
          Object.assign(item, update.$set);
          return { matchedCount: 1, modifiedCount: 1 };
        },
      };
    },
  };
}

const text = (value) => ({
  type: "Text",
  data: { props: { value }, style: {} },
});
test("migrates nested Plate and Markdown email Text values and preserves originals", async () => {
  const current = [{ type: "paragraph", content: [{ text: "Current" }] }];
  const document = {
    type: "EmailLayout",
    data: {
      children: [
        text([
          {
            type: "p",
            children: [{ text: "Hi ", bold: true }, { text: "{{name}}" }],
          },
        ]),
        text('Hello **friend** <a href="https://example.com">visit</a>'),
        text([{ type: "p", children: [{ text: "**wrapped**" }] }]),
        text(current),
      ],
    },
  };
  const templates = [
    { _id: 1, type: "email", name: "Welcome", value: document },
    { _id: 2, type: "text-message", value: "hello" },
    { _id: 3, type: "email", value: text(current) },
  ];
  const original = structuredClone(document);
  await migration.up(database(templates));
  assert.deepEqual(templates[0].legacyPlateEmailValue, original);
  const blocks = templates[0].value.data.children;
  assert.deepEqual(blocks[0].data.props.value, [
    {
      type: "paragraph",
      content: [{ text: "Hi ", marks: { bold: true } }, { text: "{{name}}" }],
    },
  ]);
  assert.deepEqual(blocks[1].data.props.value, [
    {
      type: "paragraph",
      content: [
        { text: "Hello " },
        { text: "friend", marks: { bold: true } },
        { text: " " },
        { text: "visit", url: "https://example.com" },
      ],
    },
  ]);
  assert.deepEqual(blocks[2].data.props.value, [
    {
      type: "paragraph",
      content: [{ text: "wrapped", marks: { bold: true } }],
    },
  ]);
  assert.deepEqual(blocks[3].data.props.value, current);
  assert.equal(templates[1].value, "hello");
  assert.equal(templates[2].legacyPlateEmailValue, undefined);
  const snapshot = structuredClone(templates);
  await migration.up(database(templates));
  assert.deepEqual(templates, snapshot);
});

test("detects concurrent template edits", async () => {
  const templates = [
    {
      _id: 1,
      type: "email",
      value: text([{ type: "p", children: [{ text: "old" }] }]),
    },
  ];
  await assert.rejects(
    migration.up(database(templates, true)),
    /concurrent edit/,
  );
  assert.equal(templates[0].legacyPlateEmailValue, undefined);
});
