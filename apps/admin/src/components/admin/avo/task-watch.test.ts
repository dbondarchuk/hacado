import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { emitAvoTaskReconnect, emitAvoTaskUpdate } from "./task-updates";
import { watchAvoTask } from "./task-watch";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("live updates complete a restored task without repeated status requests", async () => {
  let requests = 0;
  globalThis.fetch = (async () => {
    requests++;
    return Response.json({
      task: {
        _id: "task-1",
        conversationId: "conversation-1",
        revision: 0,
        status: "running",
        events: [],
      },
    });
  }) as typeof fetch;

  let finishInitial!: () => void;
  const initial = new Promise<void>((resolve) => {
    finishInitial = resolve;
  });

  const snapshots: string[][] = [];
  const watching = watchAvoTask({
    id: "task-1",
    onSnapshot: (task) => {
      snapshots.push(task.events.map((event) => event.id));
      finishInitial();
      return task.status === "completed";
    },
  });

  await initial;
  const event = {
    id: "result-1",
    type: "result",
    data: { text: "Done" },
    createdAt: new Date(),
  };

  emitAvoTaskUpdate({ taskId: "another-task", event });
  emitAvoTaskUpdate({ taskId: "task-1", event });
  emitAvoTaskUpdate({
    taskId: "task-1",
    event,
    status: "completed",
    revision: 1,
  });

  await watching;
  assert.equal(requests, 1);
  assert.deepEqual(snapshots, [[], ["result-1"]]);
});

test("reconnection reloads a missed result once and stops watching", async () => {
  let requests = 0;
  globalThis.fetch = (async () => {
    requests++;
    return Response.json({
      task: {
        _id: "task-2",
        conversationId: "conversation-2",
        revision: requests - 1,
        status: requests === 1 ? "running" : "completed",
        events: [],
      },
    });
  }) as typeof fetch;

  let finishInitial!: () => void;
  const initial = new Promise<void>((resolve) => {
    finishInitial = resolve;
  });

  const watching = watchAvoTask({
    id: "task-2",
    onSnapshot: (task) => {
      finishInitial();
      return task.status === "completed";
    },
  });

  await initial;
  emitAvoTaskReconnect();
  await watching;
  emitAvoTaskReconnect();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(requests, 2);
});

test("a notification reconciles only the matching running task", async () => {
  let requests = 0;
  let initialReady!: () => void;
  const initial = new Promise<void>((resolve) => {
    initialReady = resolve;
  });

  globalThis.fetch = (async () => {
    requests++;
    return Response.json({
      task: {
        _id: "task-resync",
        conversationId: "conversation",
        revision: requests - 1,
        status: requests > 1 ? "completed" : "running",
        events: [],
      },
    });
  }) as typeof fetch;

  const watching = watchAvoTask({
    id: "task-resync",
    onSnapshot: (task) => {
      initialReady();
      return task.status === "completed";
    },
  });

  await initial;
  emitAvoTaskUpdate({ taskId: "another-task", resync: true });
  emitAvoTaskUpdate({ taskId: "task-resync", resync: true });
  await watching;
  assert.equal(requests, 2);
});
