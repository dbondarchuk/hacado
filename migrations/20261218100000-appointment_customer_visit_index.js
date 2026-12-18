const indexName = "org_customer_status_datetime";

module.exports = {
  async up(db) {
    await db
      .collection("appointments")
      .createIndex(
        { organizationId: 1, customerId: 1, status: 1, dateTime: -1 },
        { name: indexName },
      );
  },
  async down(db) {
    await db.collection("appointments").dropIndex(indexName);
  },
};
