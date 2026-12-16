module.exports = {
  async up(db) {
    await db
      .collection("avo-insights")
      .createIndex({ organizationId: 1, status: 1, createdAt: -1, _id: 1 });
    await db
      .collection("avo-insight-preparation-jobs")
      .createIndex({
        organizationId: 1,
        insightId: 1,
        revision: 1,
        createdAt: -1,
      });
  },
  async down(db) {
    await db
      .collection("avo-insights")
      .dropIndex("organizationId_1_status_1_createdAt_-1__id_1");
    await db
      .collection("avo-insight-preparation-jobs")
      .dropIndex("organizationId_1_insightId_1_revision_1_createdAt_-1");
  },
};
