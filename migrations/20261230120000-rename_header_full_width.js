module.exports = {
  async up(db) {
    await db
      .collection("page-headers")
      .updateMany(
        { fullWidth: { $exists: true }, fullWidthContent: { $exists: false } },
        { $rename: { fullWidth: "fullWidthContent" } },
      );
  },

  async down(db) {
    await db
      .collection("page-headers")
      .updateMany(
        { fullWidthContent: { $exists: true }, fullWidth: { $exists: false } },
        { $rename: { fullWidthContent: "fullWidth" } },
      );
  },
};
