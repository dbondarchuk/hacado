import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { recoverAvoTask } from "./recover-task";
import { useAvoStore } from "./store";
import { emitAvoTaskUpdate, subscribeAvoTaskUpdates } from "./task-updates";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("reopening a conversation restores its waiting question", async () => {
  let saved: any;
  useAvoStore.setState({
    conversationId: "conversation-1",
    loading: false,
    messages: [
      {
        id: "user-1",
        role: "user",
        content: "Help",
        createdAt: 1,
        deliveryFailed: true,
      },
    ],
  });

  globalThis.fetch = (async (url, options) => {
    if (String(url).includes("conversationId=")) {
      return Response.json({
        task: {
          _id: "task-1",
          conversationId: "conversation-1",
          userMessageId: "user-1",
          status: "waiting_for_answer",
        },
      });
    }

    if (String(url).startsWith("/api/avo/tasks?")) {
      return Response.json({
        task: {
          _id: "task-1",
          conversationId: "conversation-1",
          revision: 1,
          status: "waiting_for_answer",
          events: [
            {
              id: "media-1",
              type: "avo.media",
              data: {
                storageKey: "private/avo-inspections/test.png",
                url: "/image",
                labelKey: "avo.siteLook.desktopScreenshot",
              },
            },
            {
              id: "result-1",
              type: "result",
              data: {
                status: "waiting_for_user",
                askUser: {
                  question: "Which one?",
                  reason: "",
                  required: true,
                  kind: "clarification",
                },
              },
            },
          ],
        },
      });
    }

    if (String(url) === "/api/avo/conversations") {
      saved = JSON.parse(String(options?.body));
      return Response.json({ conversationId: "conversation-1" });
    }

    throw new Error("Unexpected request");
  }) as typeof fetch;

  await recoverAvoTask("conversation-1", new AbortController().signal);
  const state = useAvoStore.getState();
  assert.equal(state.loading, false);
  assert.equal(state.messages[0]?.deliveryFailed, undefined);
  assert.equal(state.messages[1]?.askUser?.question, "Which one?");
  assert.equal(state.messages[1]?.taskResultEventId, "result-1");
  assert.equal(state.messages[1]?.segments?.[0]?.type, "media");
  assert.equal(saved.conversationId, "conversation-1");
});

test("a refreshed running task does not mark the user's message as failed", async () => {
  const badgeRefreshes: string[] = [];
  const unsubscribe = subscribeAvoTaskUpdates(
    (update) => {
      if (update.refreshBadge) badgeRefreshes.push(update.taskId);
    },
    () => {},
  );

  useAvoStore.setState({
    conversationId: "conversation-running",
    loading: false,
    messages: [
      {
        id: "user-running",
        role: "user",
        content: "Help",
        createdAt: 1,
        deliveryPending: true,
      },
    ],
  });

  let initial!: () => void;
  const initialSnapshot = new Promise<void>((resolve) => {
    initial = resolve;
  });

  globalThis.fetch = (async (url) => {
    if (String(url).includes("conversationId=")) {
      return Response.json({
        task: {
          _id: "running-task",
          conversationId: "conversation-running",
          status: "running",
        },
      });
    }

    if (String(url).includes("?id=")) {
      initial();
      return Response.json({
        task: {
          _id: "running-task",
          conversationId: "conversation-running",
          revision: 0,
          status: "running",
          events: [],
        },
      });
    }

    return Response.json({});
  }) as typeof fetch;

  const controller = new AbortController();
  const recovery = recoverAvoTask("conversation-running", controller.signal);
  await initialSnapshot;
  assert.equal(useAvoStore.getState().messages[0]?.deliveryFailed, undefined);
  const event = {
    id: "result-running",
    type: "result",
    data: { status: "completed", text: "Done" },
    createdAt: new Date(),
  };

  emitAvoTaskUpdate({
    taskId: "running-task",
    event,
    status: "completed",
    revision: 1,
  });

  await recovery;
  unsubscribe();
  assert.deepEqual(badgeRefreshes, ["running-task"]);
  assert.equal(useAvoStore.getState().messages[0]?.deliveryPending, undefined);
  assert.equal(useAvoStore.getState().messages[0]?.deliveryFailed, undefined);
});

test("a completed recovery stops thinking while its conversation is saved", async () => {
  useAvoStore.setState({
    conversationId: "slow-save-conversation",
    loading: false,
    recoveredTaskId: undefined,
    messages: [
      {
        id: "slow-save-user",
        role: "user",
        content: "Help",
        createdAt: 1,
        deliveryPending: true,
      },
    ],
  });

  let saveStarted!: () => void;
  let finishSave!: () => void;
  const started = new Promise<void>((resolve) => {
    saveStarted = resolve;
  });

  const saveGate = new Promise<void>((resolve) => {
    finishSave = resolve;
  });

  globalThis.fetch = (async (url, options) => {
    if (options?.method === "PATCH") {
      saveStarted();
      await saveGate;
      return Response.json({ conversationId: "slow-save-conversation" });
    }

    if (String(url).includes("conversationId=")) {
      return Response.json({
        task: {
          _id: "slow-save-task",
          conversationId: "slow-save-conversation",
          status: "completed",
        },
      });
    }

    return Response.json({
      task: {
        _id: "slow-save-task",
        conversationId: "slow-save-conversation",
        revision: 1,
        status: "completed",
        events: [
          {
            id: "slow-save-result",
            type: "result",
            data: { status: "completed", text: "Done" },
          },
        ],
      },
    });
  }) as typeof fetch;

  const recovery = recoverAvoTask(
    "slow-save-conversation",
    new AbortController().signal,
  );

  await started;
  assert.equal(useAvoStore.getState().loading, false);
  assert.equal(useAvoStore.getState().messages.at(-1)?.content, "Done");
  useAvoStore.getState().setLoading(true);
  finishSave();
  await recovery;
  assert.equal(useAvoStore.getState().loading, true);
  useAvoStore.getState().setLoading(false);
});

test("refresh restores a pending editor action without applying it", async () => {
  useAvoStore.setState({
    conversationId: "editor-conversation",
    loading: false,
    recoveredTaskId: undefined,
    messages: [
      {
        id: "editor-user",
        role: "user",
        content: "Write a post",
        createdAt: 1,
        deliveryPending: true,
      },
    ],
  });

  const proposal = {
    id: "proposal",
    kind: "generic",
    title: "Apply",
    payload: {
      avoEditorAction: {
        appId: "blog",
        surface: "blog",
        snapshot: { postId: null, draft: {} },
        proposal: { title: "Draft" },
      },
    },
  };

  globalThis.fetch = (async (url, options) => {
    if (options?.method === "PATCH") {
      return Response.json({ conversationId: "editor-conversation" });
    }

    if (String(url).includes("conversationId=")) {
      return Response.json({
        task: {
          _id: "editor-task",
          conversationId: "editor-conversation",
          status: "waiting_for_browser",
        },
      });
    }

    return Response.json({
      task: {
        _id: "editor-task",
        conversationId: "editor-conversation",
        revision: 1,
        status: "waiting_for_browser",
        events: [
          {
            id: "editor-result",
            type: "result",
            data: { status: "completed", text: "Ready", proposals: [proposal] },
          },
        ],
      },
    });
  }) as typeof fetch;

  await recoverAvoTask("editor-conversation", new AbortController().signal);
  const state = useAvoStore.getState();
  assert.equal(state.loading, false);
  assert.equal(state.messages[0]?.deliveryFailed, undefined);
  assert.deepEqual(state.messages.at(-1)?.proposals, [proposal]);
  assert.equal(state.messages.at(-1)?.taskId, "editor-task");
});
