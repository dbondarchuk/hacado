const BACKUPS = [
  ["blog-posts", "legacyPlateContent"],
  ["pages", "legacyPlatePageContent"],
  ["templates", "legacyPlateEmailValue"],
  ["page-footers", "legacyPlateFooterContent"],
];

module.exports = {
  async up(db) {
    for (const [collection, field] of BACKUPS) {
      const result = await db.collection(collection).updateMany(
        { [field]: { $exists: true } },
        { $unset: { [field]: "" } },
      );

      console.log(
        `[legacy Plate cleanup] Removed ${field} from ${result.modifiedCount} ${collection} document(s).`,
      );
    }
  },

  async down() {
    throw new Error(
      "Legacy Plate backups were deleted and cannot be restored by this migration.",
    );
  },
};
