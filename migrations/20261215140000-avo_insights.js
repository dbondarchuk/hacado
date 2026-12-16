module.exports = {
  async up(db) {
    await db
      .collection("avo-insights")
      .createIndex(
        { organizationId: 1, detectorId: 1, occurrenceKey: 1 },
        { unique: true },
      );

    await db
      .collection("avo-insights")
      .createIndex({ organizationId: 1, status: 1, expiresAt: 1 });

    await db
      .collection("avo-insights")
      .createIndex({ organizationId: 1, memberIds: 1, status: 1 });

    await db
      .collection("avo-insights")
      .createIndex({ organizationId: 1, "entityRefs.id": 1 });

    await db
      .collection("avo-insight-preferences")
      .createIndex(
        { organizationId: 1, memberId: 1, insightId: 1 },
        { unique: true },
      );

    await db.collection("avo-insight-preparations").createIndex({
      organizationId: 1,
      insightId: 1,
      memberId: 1,
      createdAt: -1,
    });

    await db
      .collection("avo-insight-executions")
      .createIndex({ organizationId: 1, insightId: 1 });

    await db
      .collection("avo-insight-settings")
      .createIndex({ organizationId: 1 }, { unique: true });

    await db
      .collection("avo-seasonal-campaigns")
      .createIndex({ organizationId: 1, insightId: 1 }, { unique: true });
  },
  async down(db) {
    // Preserve review and execution history on rollback.
    await db.collection("avo-insights").dropIndexes();
    await db.collection("avo-insight-preferences").dropIndexes();
    await db.collection("avo-insight-preparations").dropIndexes();
    await db.collection("avo-insight-executions").dropIndexes();
    await db.collection("avo-insight-settings").dropIndexes();
    await db.collection("avo-seasonal-campaigns").dropIndexes();
  },
};
