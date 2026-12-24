import assert from "node:assert/strict";
import { test } from "node:test";
import { emitAvoTaskUpdate, subscribeAvoTaskUpdates } from "./task-updates";

test("task updates are shared through the browser across independently loaded components", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  const browser = new EventTarget();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: browser,
  });

  try {
    const received: string[] = [];
    const unsubscribe = subscribeAvoTaskUpdates(
      (update) => received.push(update.taskId),
      () => {},
    );

    browser.dispatchEvent(
      new CustomEvent("hacado:avo-task-update", {
        detail: { taskId: "from-stream" },
      }),
    );

    browser.addEventListener("hacado:avo-task-update", (event) =>
      received.push((event as CustomEvent).detail.taskId),
    );

    emitAvoTaskUpdate({ taskId: "from-chat" });
    unsubscribe();
    assert.deepEqual(received, ["from-stream", "from-chat", "from-chat"]);
  } finally {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
