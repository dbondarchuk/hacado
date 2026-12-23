const assert = require("node:assert/strict");
const test = require("node:test");
const migration = require("../migrations/20261223150000-migrate_footer_plate_text.js");

function database(pages, conflict = false) {
  return {
    collection(name) {
      assert.equal(name, "page-footers");
      return {
        find() {
          return (async function* () {
            for (const page of pages)
              if ("content" in page && !("legacyPlateFooterContent" in page))
                yield structuredClone(page);
          })();
        },
        async updateOne(filter, update) {
          const page = pages.find((item) => item._id === filter._id);
          if (
            conflict ||
            JSON.stringify(page.content) !== JSON.stringify(filter.content) ||
            "legacyPlateFooterContent" in page
          )
            return { matchedCount: 0, modifiedCount: 0 };
          Object.assign(page, update.$set);
          return { matchedCount: 1, modifiedCount: 1 };
        },
      };
    },
  };
}

test("migrates nested legacy Text blocks, preserves other blocks and backups, and is idempotent", async () => {
  const legacy = [
    {
      type: "p",
      children: [
        { text: "Hello", bold: true },
        { type: "a", url: "/about", children: [{ text: " link" }] },
      ],
    },
  ];
  const current = [{ type: "paragraph", content: [{ text: "current" }] }];
  const content = {
    type: "PageLayout",
    data: {
      props: {
        children: [
          {
            id: "a",
            type: "Text",
            data: { props: { value: legacy }, style: { color: "red" } },
          },
          { id: "b", type: "Text", data: { props: { value: current } } },
          { id: "c", type: "Other", data: { props: { value: legacy } } },
        ],
      },
    },
  };
  const pages = [
    { _id: 1, content },
    { _id: 2, content: { type: "Text", data: { props: { value: current } } } },
  ];
  const original = structuredClone(content);
  await migration.up(database(pages));
  assert.deepEqual(pages[0].legacyPlateFooterContent, original);
  const blocks = pages[0].content.data.props.children;
  assert.deepEqual(blocks[0].data.props.value, [
    {
      type: "paragraph",
      content: [
        { text: "Hello", marks: { bold: true } },
        { text: " link", url: "/about" },
      ],
    },
  ]);
  assert.deepEqual(blocks[0].data.style, { color: "red" });
  assert.deepEqual(blocks[1].data.props.value, current);
  assert.deepEqual(blocks[2].data.props.value, legacy);
  assert.equal(pages[1].legacyPlateFooterContent, undefined);
  const snapshot = structuredClone(pages);
  await migration.up(database(pages));
  assert.deepEqual(pages, snapshot);
});

test("reports concurrent edits for retry without overwriting content", async () => {
  const pages = [
    {
      _id: 1,
      content: {
        type: "Text",
        data: {
          props: { value: [{ type: "p", children: [{ text: "old" }] }] },
        },
      },
    },
  ];
  await assert.rejects(migration.up(database(pages, true)), /concurrent edit/);
  assert.equal(pages[0].legacyPlateFooterContent, undefined);
});
