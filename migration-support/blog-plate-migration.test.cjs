const assert = require("node:assert/strict");
const test = require("node:test");
const migration = require("../migrations/20261223120000-migrate_blog_plate_content.js");

function database(posts, conflict = false) {
  return { collection(name) {
    assert.equal(name, "blog-posts");
    return {
      find() { return (async function* () {
        for (const post of posts) if (Array.isArray(post.content) && !("legacyPlateContent" in post)) yield { ...post };
      })(); },
      async updateOne(filter, update) {
        const post = posts.find((item) => item._id === filter._id);
        if (conflict || JSON.stringify(post.content) !== JSON.stringify(filter.content) || "legacyPlateContent" in post) return { matchedCount: 0, modifiedCount: 0 };
        Object.assign(post, update.$set);
        return { matchedCount: 1, modifiedCount: 1 };
      },
    };
  } };
}

test("migrates legacy and mixed content once while retaining the original", async () => {
  const legacy = [{ type: "p", children: [{ text: "Hello", bold: true }] }, { type: "paragraph", content: [{ text: "new" }] }];
  const current = [{ type: "paragraph", content: [{ text: "existing" }] }];
  const posts = [{ _id: 1, content: legacy }, { _id: 2, content: current }, { _id: 3, content: null }];
  await migration.up(database(posts));
  assert.deepEqual(posts[0].legacyPlateContent, legacy);
  assert.deepEqual(posts[0].content, [{ type: "paragraph", content: [{ text: "Hello", marks: { bold: true } }] }, { type: "paragraph", content: [{ text: "new" }] }]);
  assert.equal(posts[1].content, current);
  assert.equal(posts[2].content, null);
  const snapshot = structuredClone(posts);
  await migration.up(database(posts));
  assert.deepEqual(posts, snapshot);
});

test("reports concurrent edits so migration can be retried", async () => {
  const posts = [{ _id: 1, content: [{ type: "p", children: [{ text: "old" }] }] }];
  await assert.rejects(migration.up(database(posts, true)), /concurrent edit/);
  assert.equal(posts[0].legacyPlateContent, undefined);
});

