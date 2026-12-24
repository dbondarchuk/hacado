"use client";

import type { AvoTaskUpdate } from "@hacado/avo-runtime/task-events";

const updates = new EventTarget();
const UPDATE = "hacado:avo-task-update";
const RECONNECT = "hacado:avo-task-reconnect";
const OPEN_TASK = "hacado:avo-open-task";

function eventTarget(): EventTarget {
  return typeof window === "undefined" ? updates : window;
}

export function emitAvoTaskUpdate(update: AvoTaskUpdate) {
  eventTarget().dispatchEvent(new CustomEvent(UPDATE, { detail: update }));
}

export function emitAvoTaskReconnect() {
  eventTarget().dispatchEvent(new Event(RECONNECT));
}

export function openAvoTask(taskId: string) {
  eventTarget().dispatchEvent(new CustomEvent(OPEN_TASK, { detail: taskId }));
}

export function subscribeOpenAvoTask(handler: (taskId: string) => void) {
  const listener = (event: Event) =>
    handler((event as CustomEvent<string>).detail);

  const target = eventTarget();
  target.addEventListener(OPEN_TASK, listener);
  return () => target.removeEventListener(OPEN_TASK, listener);
}

export function subscribeAvoTaskUpdates(
  onUpdate: (update: AvoTaskUpdate) => void,
  onReconnect: () => void,
) {
  const listener = (event: Event) =>
    onUpdate((event as CustomEvent<AvoTaskUpdate>).detail);

  const target = eventTarget();
  target.addEventListener(UPDATE, listener);
  target.addEventListener(RECONNECT, onReconnect);
  return () => {
    target.removeEventListener(UPDATE, listener);
    target.removeEventListener(RECONNECT, onReconnect);
  };
}
