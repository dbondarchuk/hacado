// Snapshot of the editor's Plate conversion as of this migration. Keep stable
// so future editor changes do not change the result of an existing migration.
const {
  isBodyTextValue,
  toBodyTextValue,
} = require("../migration-support/blog-plate-value.ts");
const PROGRESS_INTERVAL = 100;

module.exports = {
  async up(db) {
    console.log(
      "[blog content migration] Starting scan of posts with array content and no backup.",
    );

    const posts = db.collection("blog-posts");
    const cursor = posts.find(
      { content: { $type: "array" }, legacyPlateContent: { $exists: false } },
      { projection: { content: 1, slug: 1, title: 1, organizationId: 1 } },
    );

    let migrated = 0;
    let conflicts = 0;
    let scanned = 0;
    let alreadyCurrent = 0;

    for await (const post of cursor) {
      scanned++;
      const postDescription = `post ${post._id}, slug ${post.slug ?? "(missing)"}, title ${post.title ?? "(missing)"}, organization ${post.organizationId ?? "(missing)"}`;
      console.log(`[blog content migration] Starting ${postDescription}.`);

      if (isBodyTextValue(post.content)) {
        alreadyCurrent++;
        console.log(
          `[blog content migration] Skipped ${postDescription}: content is already current.`,
        );
      } else {
        const result = await posts.updateOne(
          {
            _id: post._id,
            content: post.content,
            legacyPlateContent: { $exists: false },
          },
          {
            $set: {
              content: toBodyTextValue(post.content),
              legacyPlateContent: post.content,
            },
          },
        );

        migrated += result.modifiedCount;
        if (!result.matchedCount) {
          conflicts++;
          console.warn(
            `[blog content migration] Concurrent edit detected for ${postDescription}; will require a retry.`,
          );
        } else {
          console.log(`[blog content migration] Processed ${postDescription}.`);
        }
      }

      if (scanned % PROGRESS_INTERVAL === 0) {
        console.log(
          `[blog content migration] Progress: scanned=${scanned}, migrated=${migrated}, alreadyCurrent=${alreadyCurrent}, conflicts=${conflicts}.`,
        );
      }
    }

    console.log(
      `[blog content migration] Scan complete: scanned=${scanned}, migrated=${migrated}, alreadyCurrent=${alreadyCurrent}, conflicts=${conflicts}.`,
    );

    if (conflicts) {
      throw new Error(
        `Blog content migration encountered ${conflicts} concurrent edit(s); rerun it.`,
      );
    }
  },

  async down() {
    console.log(
      "Skipping down: restoring old content could overwrite later edits. Original values are stored in legacyPlateContent.",
    );
  },
};
