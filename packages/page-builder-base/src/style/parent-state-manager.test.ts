import assert from "node:assert/strict";
import { test } from "node:test";
import { ParentStateManager } from "./parent-state-manager";

test("first-time reveals work for sections larger than the viewport", (t) => {
  const previous = globalThis.IntersectionObserver;
  const observers: {
    callback: IntersectionObserverCallback;
    options?: IntersectionObserverInit;
  }[] = [];

  globalThis.IntersectionObserver = class {
    constructor(
      callback: IntersectionObserverCallback,
      options?: IntersectionObserverInit,
    ) {
      observers.push({ callback, options });
    }
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;

  t.after(() => {
    globalThis.IntersectionObserver = previous;
  });

  const attributes = new Map<string, string>();
  const element = {
    hasAttribute: (name: string) => attributes.has(name),
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => attributes.set(name, value),
    removeAttribute: (name: string) => attributes.delete(name),
  } as unknown as Element;

  const manager = ParentStateManager.getInstance();
  manager.initializeElement(element, [
    { state: "firstTimeInView", target: { type: "self" } },
  ]);

  assert.equal(observers[0]?.options?.threshold, 0);
  observers[0]!.callback(
    [{ isIntersecting: true } as IntersectionObserverEntry],
    {} as IntersectionObserver,
  );

  assert.equal(element.getAttribute("data-parent-0-firstTimeInView"), "true");
  observers[0]!.callback(
    [{ isIntersecting: false } as IntersectionObserverEntry],
    {} as IntersectionObserver,
  );

  assert.equal(element.getAttribute("data-parent-0-firstTimeInView"), "true");

  manager.initializeElement(element, [
    { state: "inView", target: { type: "self" } },
  ]);

  assert.equal(observers[1]?.options?.threshold, 0.1);
  manager.cleanupElement(element.getAttribute("data-parent-state-id")!);
});
