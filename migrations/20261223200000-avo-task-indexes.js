module.exports = {
  async up(db) {
    const tasks = db.collection("avo_tasks");

    await tasks.createIndex(
      { organizationId: 1, userId: 1, updatedAt: -1, _id: 1 },
      { name: "owner_recent_tasks" },
    );
    await tasks.createIndex(
      { status: 1, executionId: 1, createdAt: 1 },
      { name: "unclaimed_task_recovery" },
    );
    await tasks.createIndex(
      { status: 1, startedAt: 1 },
      { name: "expired_task_recovery" },
    );
    await tasks.createIndex(
      {
        organizationId: 1,
        userId: 1,
        conversationId: 1,
        userMessageId: 1,
        updatedAt: -1,
      },
      { name: "conversation_message_task" },
    );
    await tasks.createIndex(
      { "pendingNotifications.eventId": 1 },
      { name: "pending_task_notifications", sparse: true },
    );
  },

  async down(db) {
    const tasks = db.collection("avo_tasks");

    await tasks.dropIndex("owner_recent_tasks");
    await tasks.dropIndex("unclaimed_task_recovery");
    await tasks.dropIndex("expired_task_recovery");
    await tasks.dropIndex("conversation_message_task");
    await tasks.dropIndex("pending_task_notifications");
  },
};
