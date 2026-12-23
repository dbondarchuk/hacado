// Frozen, self-contained snapshot of the email editor conversion.
// Generated from email text markdown and rte-inline markdown using esbuild.
const { isBodyTextValue } = require("../migration-support/blog-plate-value.ts");
const {
  emailMarkdownToRichText,
  normalizeRichTextValue,
} = require("../migration-support/email-plate-converter.cjs");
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
    // A Text block's value is editor data, not another email-builder tree.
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

      if (
        typeof text === "string" ||
        (Array.isArray(text) && !isBodyTextValue(text))
      ) {
        result[key] = {
          ...item,
          props: {
            ...props,
            value:
              typeof text === "string"
                ? emailMarkdownToRichText(text)
                : normalizeRichTextValue(text),
          },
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
      "[email text migration] Starting scan of email templates with content and no backup.",
    );
    const templates = db.collection("templates");
    const cursor = templates.find(
      {
        type: "email",
        value: { $exists: true },
        legacyPlateEmailValue: { $exists: false },
      },
      { projection: { value: 1, name: 1, organizationId: 1 } },
    );

    let migrated = 0;
    let conflicts = 0;
    let scanned = 0;
    let alreadyCurrent = 0;
    for await (const template of cursor) {
      scanned++;
      const templateDescription = `template ${template._id}, name ${template.name ?? "(missing)"}, organization ${template.organizationId ?? "(missing)"}`;
      console.log(`[email text migration] Starting ${templateDescription}.`);
      const converted = convertBlocks(template.value);
      if (!converted.changed) {
        alreadyCurrent++;
        console.log(
          `[email text migration] Skipped ${templateDescription}: no legacy Text blocks.`,
        );
      } else {
        const result = await templates.updateOne(
          {
            _id: template._id,
            type: "email",
            value: template.value,
            legacyPlateEmailValue: { $exists: false },
          },
          {
            $set: {
              value: converted.value,
              legacyPlateEmailValue: template.value,
            },
          },
        );

        if (!result.matchedCount) {
          conflicts++;
          console.warn(
            `[email text migration] Concurrent edit detected for ${templateDescription}; will require a retry.`,
          );
        } else {
          migrated += result.modifiedCount;
          console.log(
            `[email text migration] Processed ${templateDescription}.`,
          );
        }
      }
      if (scanned % PROGRESS_INTERVAL === 0) {
        console.log(
          `[email text migration] Progress: scanned=${scanned}, migrated=${migrated}, alreadyCurrent=${alreadyCurrent}, conflicts=${conflicts}.`,
        );
      }
    }

    console.log(
      `[email text migration] Scan complete: scanned=${scanned}, migrated=${migrated}, alreadyCurrent=${alreadyCurrent}, conflicts=${conflicts}.`,
    );
    if (conflicts)
      throw new Error(
        `Email text migration encountered ${conflicts} concurrent edit(s); rerun it.`,
      );
  },

  async down() {
    console.log(
      "Skipping down: restoring old content could overwrite later edits. Original values are stored in legacyPlateEmailValue.",
    );
  },
};
