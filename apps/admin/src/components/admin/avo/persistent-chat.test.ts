import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { runPersistentAvoChat } from "./persistent-chat";
import { emitAvoTaskUpdate } from "./task-updates";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("a persisted chat replays progress and returns the saved result", async () => {
  const requests: any[] = [];
  globalThis.fetch = (async (url, options) => {
    if (options?.method === "POST") {
      requests.push(JSON.parse(String(options.body)));
      return Response.json({ id: "task-1", revision: 0 });
    }

    return Response.json({
      task: {
        _id: "task-1",
        conversationId: "conversation-1",
        revision: 1,
        status: "completed",
        events: [
          { id: "delta-1", type: "avo.delta", data: { text: "Hello" } },
          {
            id: "result-1",
            type: "result",
            data: { status: "completed", text: "Hello" },
          },
        ],
      },
    });
  }) as typeof fetch;

  const result = await runPersistentAvoChat({
    requestId: "task-1",
    userMessageId: "user-1",
    conversationId: "conversation-1",
    message: "Hi",
    context: { route: "/dashboard", surface: "dashboard", mode: "other" },
  });

  assert.equal(requests[0].operation, "start");
  assert.equal(result.taskId, "task-1");
  assert.equal(result.taskResultEventId, "result-1");
  assert.equal(result.status, "completed");
});

test("editor turns are submitted as persistent tasks with their original snapshot", async () => {
  let submitted: any;
  globalThis.fetch = (async (_url, options) => {
    if (options?.method === "POST") {
      submitted = JSON.parse(String(options.body));
      return Response.json({ id: "editor-task", revision: 0 });
    }

    return Response.json({
      task: {
        _id: "editor-task",
        conversationId: "conversation",
        revision: 1,
        status: "waiting_for_browser",
        events: [
          {
            id: "result",
            type: "result",
            data: {
              status: "completed",
              text: "Ready",
              proposals: [
                {
                  id: "proposal",
                  kind: "generic",
                  title: "Apply",
                  payload: { avoEditorAction: { surface: "blog" } },
                },
              ],
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  const editorRequest = {
    kind: "app_editor" as const,
    appId: "app",
    surface: "blog" as const,
    request: { actionId: "generate_post", instruction: "Write" },
    snapshot: { postId: null, draft: {} },
  };

  const result = await runPersistentAvoChat({
    requestId: "editor-task",
    userMessageId: "user",
    conversationId: "conversation",
    message: "Write",
    context: { route: "/dashboard", surface: "blog", mode: "create" },
    backgroundTurn: editorRequest,
  });

  assert.equal(submitted.operation, "start_editor");
  assert.deepEqual(submitted.editorRequest, editorRequest);
  assert.equal(result.taskResultEventId, "result");
  assert.equal(result.status, "completed");
});

test("a running chat delivers intermediate text and finishes from live task updates", async () => {
  let snapshotRead!: () => void;
  const initial = new Promise<void>((resolve) => {
    snapshotRead = resolve;
  });

  let textReceived!: () => void;
  const streamed = new Promise<void>((resolve) => {
    textReceived = resolve;
  });

  let text = "";
  globalThis.fetch = (async (_url, options) => {
    if (options?.method === "POST") return Response.json({ id: "live-task" });

    snapshotRead();
    return Response.json({
      task: {
        _id: "live-task",
        conversationId: "live-conversation",
        revision: 0,
        status: "running",
        events: [],
      },
    });
  }) as typeof fetch;

  const result = runPersistentAvoChat({
    requestId: "live-task",
    userMessageId: "user-1",
    conversationId: "live-conversation",
    message: "Hi",
    context: { route: "/dashboard", surface: "dashboard", mode: "other" },
    handlers: {
      onTextDelta: (chunk) => {
        text += chunk;
        textReceived();
      },
    },
  });

  await initial;
  emitAvoTaskUpdate({
    taskId: "live-task",
    event: {
      id: "delta-live",
      type: "avo.delta",
      data: { text: "Working" },
      createdAt: new Date(),
    },
  });

  await streamed;
  assert.equal(text, "Working");
  emitAvoTaskUpdate({
    taskId: "live-task",
    status: "completed",
    revision: 1,
    event: {
      id: "result-live",
      type: "result",
      data: { status: "completed", text: "Done" },
      createdAt: new Date(),
    },
  });

  assert.equal((await result).taskResultEventId, "result-live");
});

test("an answer resumes the owning task with its revision and stable message id", async () => {
  let answer: any;
  let reads = 0;
  globalThis.fetch = (async (_url, options) => {
    if (options?.method === "POST") {
      answer = JSON.parse(String(options.body));
      return Response.json({ id: "task-1", revision: 2 });
    }

    reads += 1;
    return Response.json({
      task: {
        _id: "task-1",
        conversationId: "conversation-1",
        revision: reads === 1 ? 1 : 3,
        status: reads === 1 ? "waiting_for_answer" : "completed",
        events:
          reads === 1
            ? [
                {
                  id: "question-1",
                  type: "result",
                  data: {
                    status: "waiting_for_user",
                    askUser: { question: "Which one?" },
                  },
                },
              ]
            : [
                { id: "question-1", type: "result", data: {} },
                { id: "answer-1", type: "answer", data: "First" },
                {
                  id: "result-2",
                  type: "result",
                  data: { status: "completed", text: "Done" },
                },
              ],
      },
    });
  }) as typeof fetch;

  const result = await runPersistentAvoChat({
    requestId: "new-id",
    userMessageId: "answer-1",
    conversationId: "conversation-1",
    message: "First",
    context: { route: "/dashboard", surface: "dashboard", mode: "other" },
    replyToQuestion: "Which one?",
    messages: [
      {
        id: "assistant-1",
        taskId: "task-1",
        role: "assistant",
        content: "Which one?",
        createdAt: Date.now(),
        askUser: {
          question: "Which one?",
          reason: "",
          required: true,
          kind: "clarification",
        },
      },
    ],
  });

  assert.deepEqual(answer, {
    operation: "answer",
    id: "task-1",
    revision: 1,
    eventId: "answer-1",
    message: "First",
  });

  assert.equal(result.taskResultEventId, "result-2");
});

test("an explicit stop records cancellation even before submission starts", async () => {
  const requests: any[] = [];
  globalThis.fetch = (async (_url, options) => {
    requests.push(JSON.parse(String(options?.body)));
    return Response.json({ ok: true });
  }) as typeof fetch;

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    runPersistentAvoChat({
      requestId: "task-1",
      userMessageId: "user-1",
      message: "Hi",
      context: { route: "/dashboard", surface: "dashboard", mode: "other" },
      signal: controller.signal,
    }),
  );

  assert.deepEqual(requests, [{ id: "task-1", operation: "cancel" }]);
});
