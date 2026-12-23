import assert from "node:assert/strict";
import { test } from "node:test";
import { runModelTurn } from "../orchestration/orchestrator";

const failure = {
  code: "timeout",
  message: "other side closed",
  retryable: true,
  provider: "gateway",
} as const;

const result = {
  text: "Recovered",
  toolCalls: [],
  usage: {},
  finishReason: "stop",
  model: "test",
  provider: "gateway",
  durationMs: 1,
};

test("uses a non-streaming request after two dropped streams", async () => {
  let streams = 0;
  let generates = 0;
  const events: unknown[] = [];
  const provider = {
    id: "gateway",
    async *stream() {
      streams++;
      yield { type: "error", error: failure };
    },
    async generate() {
      generates++;
      return result;
    },
  } as any;

  const actual = await runModelTurn({
    provider,
    task: "document_editing",
    model: "test",
    messages: [],
    tools: [],
    onEvent: (event) => events.push(event),
  });

  assert.equal(actual, result);
  assert.equal(streams, 2);
  assert.equal(generates, 1);
  assert.deepEqual(events, [{ type: "text-delta", text: "Recovered" }]);
});

test("discards partial text from failed attempts before recovering", async () => {
  let streams = 0;
  let generates = 0;
  const events: unknown[] = [];
  const provider = {
    id: "gateway",
    async *stream() {
      streams++;
      yield { type: "text-delta", textDelta: "partial" };
      yield { type: "error", error: failure };
    },
    async generate() {
      generates++;
      return result;
    },
  } as any;

  const actual = await runModelTurn({
    provider,
    task: "document_editing",
    model: "test",
    messages: [],
    tools: [],
    onEvent: (event) => events.push(event),
  });

  assert.equal(actual, result);
  assert.equal(streams, 2);
  assert.equal(generates, 1);
  assert.deepEqual(events, [{ type: "text-delta", text: "Recovered" }]);
});
