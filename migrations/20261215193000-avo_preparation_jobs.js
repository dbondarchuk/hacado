module.exports = {
  async up(db) {
    await db
      .collection("avo-insight-preparation-jobs")
      .createIndex({ organizationId: 1, insightId: 1, createdAt: -1 });
  },
  async down(db) {
    await db.collection("avo-insight-preparation-jobs").dropIndexes();
  },
};
