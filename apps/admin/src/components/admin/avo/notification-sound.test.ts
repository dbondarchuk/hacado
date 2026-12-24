import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isAvoNotificationSoundEvent,
  playAvoNotificationSound,
} from "./notification-sound";

test("sound is limited to completed tasks and requests for input", () => {
  const event = {
    id: "result-1",
    type: "result",
    data: null,
    createdAt: new Date(),
  };

  for (const status of [
    "completed",
    "waiting_for_answer",
    "waiting_for_browser",
  ] as const) {
    assert.equal(
      isAvoNotificationSoundEvent({ taskId: "task", status, event }),
      true,
    );
  }

  assert.equal(
    isAvoNotificationSoundEvent({ taskId: "task", status: "running", event }),
    false,
  );

  assert.equal(
    isAvoNotificationSoundEvent({
      taskId: "task",
      status: "completed",
      event: { ...event, type: "browser_action_applied" },
    }),
    false,
  );
});

test("sound plays once for a hidden tab and never for a visible tab", async () => {
  const previous = new Map(
    ["document", "navigator", "localStorage", "Audio"].map((key) => [
      key,
      Object.getOwnPropertyDescriptor(globalThis, key),
    ]),
  );

  let plays = 0;
  const state = { visibilityState: "visible" };
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: state,
  });

  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {},
  });

  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });

  Object.defineProperty(globalThis, "Audio", {
    configurable: true,
    value: class {
      currentTime = 0;
      play() {
        plays++;
        return Promise.resolve();
      }
    },
  });

  try {
    const update = {
      taskId: "task",
      status: "completed" as const,
      event: {
        id: "hidden-test-result",
        type: "result",
        data: null,
        createdAt: new Date(),
      },
    };

    playAvoNotificationSound(update);
    assert.equal(plays, 0);
    state.visibilityState = "hidden";
    playAvoNotificationSound(update);
    playAvoNotificationSound(update);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(plays, 1);
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
