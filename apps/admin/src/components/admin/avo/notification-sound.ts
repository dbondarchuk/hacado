"use client";

import type { AvoTaskUpdate } from "@hacado/avo-runtime/task-events";

const SOUND_URL = "/avo-notification.mp3";
const RECENT_EVENTS_KEY = "avo:notification-sound-events";
const recentEvents = new Set<string>();
let sound: HTMLAudioElement | undefined;
let audioContext: AudioContext | undefined;
let audioBuffer: Promise<AudioBuffer | undefined> | undefined;

function audio() {
  if (!sound) {
    sound = new Audio(SOUND_URL);
    sound.preload = "auto";
    sound.volume = 1;
  }

  return sound;
}

/** Allow browsers that require a user gesture to play later while the tab is hidden. */
export function prepareAvoNotificationSound() {
  let active = true;
  if (typeof AudioContext !== "undefined" && !audioContext) {
    try {
      audioContext = new AudioContext();
      const context = audioContext;
      audioBuffer = fetch(SOUND_URL)
        .then((response) => {
          if (!response.ok) throw new Error("Notification sound unavailable");

          return response.arrayBuffer();
        })
        .then((data) => context.decodeAudioData(data))
        .catch(() => undefined);
    } catch {
      // The audio element remains available if Web Audio is unsupported.
    }
  }

  const finishUnlock = () => {
    if (!active) return;

    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };

  const unlock = () => {
    if (audioContext?.state === "suspended") {
      void audioContext
        .resume()
        .then(finishUnlock)
        .catch(() => undefined);
    }

    const player = audio();
    player.muted = true;
    void player
      .play()
      .then(() => {
        if (player.muted) {
          player.pause();
          player.currentTime = 0;
          player.muted = false;
        }

        finishUnlock();
      })
      .catch(() => {
        player.muted = false;
      });
  };

  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  return () => {
    active = false;
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
}

export function isAvoNotificationSoundEvent(update: AvoTaskUpdate) {
  return (
    update.event?.type === "result" &&
    Boolean(update.event.id) &&
    (update.status === "completed" ||
      update.status === "waiting_for_answer" ||
      update.status === "waiting_for_browser")
  );
}

export function playAvoNotificationSound(update: AvoTaskUpdate) {
  if (
    typeof document === "undefined" ||
    document.visibilityState !== "hidden" ||
    !isAvoNotificationSoundEvent(update)
  ) {
    return;
  }

  const eventId = update.event!.id;
  const play = async () => {
    if (document.visibilityState !== "hidden" || recentEvents.has(eventId)) {
      return;
    }

    let events: string[] = [];
    try {
      const saved = JSON.parse(
        localStorage.getItem(RECENT_EVENTS_KEY) ?? "[]",
      ) as unknown;

      events = Array.isArray(saved)
        ? saved.filter((entry): entry is string => typeof entry === "string")
        : [];

      if (events.includes(eventId)) return;
    } catch {
      // Playback can still work if browser storage is unavailable.
    }

    recentEvents.add(eventId);
    if (recentEvents.size > 50) {
      recentEvents.delete(recentEvents.values().next().value!);
    }

    try {
      const buffer = await audioBuffer;
      if (document.visibilityState !== "hidden") {
        recentEvents.delete(eventId);
        return;
      }

      if (audioContext?.state === "running" && buffer) {
        const source = audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContext.destination);
        source.start();
      } else {
        const player = audio();
        player.muted = false;
        player.currentTime = 0;
        await player.play();
      }

      try {
        localStorage.setItem(
          RECENT_EVENTS_KEY,
          JSON.stringify([...events.slice(-49), eventId]),
        );
      } catch {
        // In-memory deduplication still applies in this tab.
      }
    } catch (error) {
      recentEvents.delete(eventId);
      console.warn("Could not play Avo notification sound", error);
    }
  };

  if (navigator.locks) {
    void navigator.locks
      .request("avo:notification-sound", play)
      .catch(() => undefined);
  } else {
    void play();
  }
}
