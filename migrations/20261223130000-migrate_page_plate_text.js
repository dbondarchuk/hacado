// Use the frozen Plate converter shared with the blog content migration.
const {
  isBodyTextValue,
  toBodyTextValue,
} = require("../migration-support/blog-plate-value.ts");
const PROGRESS_INTERVAL = 100;

function convertBlocks(value) {
  if (Array.isArray(value)) {
    let changed = false;
    const result = value.map((item) => {
      const converted = convertBlocks(item);
      changed ||= converted.changed;
      return converted.value;
    });

    return { value: changed ? result : value, changed };
  }

  if (!value || typeof value !== "object") return { value, changed: false };

  let changed = false;
  const result = {};
  for (const [key, item] of Object.entries(value)) {
    // A Text block's value is editor data, not another page-builder tree.
    if (
      value.type === "Text" &&
      key === "data" &&
      item &&
      typeof item === "object" &&
      !Array.isArray(item)
    ) {
      const props = item.props;
      const text =
        props && typeof props === "object" && !Array.isArray(props)
          ? props.value
          : undefined;

      if (Array.isArray(text) && !isBodyTextValue(text)) {
        result[key] = {
          ...item,
          props: { ...props, value: toBodyTextValue(text) },
        };
        changed = true;
        continue;
      }
    }

    const converted = convertBlocks(item);
    result[key] = converted.value;
    changed ||= converted.changed;
  }
  return { value: changed ? result : value, changed };
}

module.exports = {
  async up(db) {
    console.log(
      "[page text migration] Starting scan of pages with content and no backup.",
    );
    const pages = db.collection("pages");
    const cursor = pages.find(
      {
        content: { $exists: true },
        legacyPlatePageContent: { $exists: false },
      },
      { projection: { content: 1, slug: 1, title: 1, organizationId: 1 } },
    );

    let migrated = 0;
    let conflicts = 0;
    let scanned = 0;
    let alreadyCurrent = 0;
    for await (const page of cursor) {
      scanned++;
      const pageDescription = `page ${page._id}, slug ${page.slug ?? "(missing)"}, title ${page.title ?? "(missing)"}, organization ${page.organizationId ?? "(missing)"}`;
      console.log(`[page text migration] Starting ${pageDescription}.`);
      const converted = convertBlocks(page.content);
      if (!converted.changed) {
        alreadyCurrent++;
        console.log(
          `[page text migration] Skipped ${pageDescription}: no legacy Text blocks.`,
        );
      } else {
        const result = await pages.updateOne(
          {
            _id: page._id,
            content: page.content,
            legacyPlatePageContent: { $exists: false },
          },
          {
            $set: {
              content: converted.value,
              legacyPlatePageContent: page.content,
            },
          },
        );

        if (!result.matchedCount) {
          conflicts++;
          console.warn(
            `[page text migration] Concurrent edit detected for ${pageDescription}; will require a retry.`,
          );
        } else {
          migrated += result.modifiedCount;
          console.log(`[page text migration] Processed ${pageDescription}.`);
        }
      }
      if (scanned % PROGRESS_INTERVAL === 0) {
        console.log(
          `[page text migration] Progress: scanned=${scanned}, migrated=${migrated}, alreadyCurrent=${alreadyCurrent}, conflicts=${conflicts}.`,
        );
      }
    }

    console.log(
      `[page text migration] Scan complete: scanned=${scanned}, migrated=${migrated}, alreadyCurrent=${alreadyCurrent}, conflicts=${conflicts}.`,
    );
    if (conflicts)
      throw new Error(
        `Page text migration encountered ${conflicts} concurrent edit(s); rerun it.`,
      );
  },

  async down() {
    console.log(
      "Skipping down: restoring old content could overwrite later edits. Original values are stored in legacyPlatePageContent.",
    );
  },
};
