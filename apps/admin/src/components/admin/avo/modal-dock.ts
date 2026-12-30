const WIDE_MODAL_LAYER_RATIO = 0.7;
const WIDE_MODAL_MIN_PX = 960;
const SIDE_DOCK_MIN_VIEWPORT = 768;

export type AvoModalDock = {
  host: HTMLElement;
  mode: "side" | "overlay";
};

export type AvoDockSizing = { update(): void; restore(): void };

/** Grow a dock host for the chat without exceeding its own maximum height. */
export function sizeAvoDockHost(host: HTMLElement): AvoDockSizing {
  const originalValue = host.style.getPropertyValue("min-height");
  const originalPriority = host.style.getPropertyPriority("min-height");
  const currentMin = window.getComputedStyle(host).minHeight;
  const min = CSS.supports("min-height", `max(0px, ${currentMin})`)
    ? currentMin
    : "0px";

  return {
    update() {
      const currentMax = window.getComputedStyle(host).maxHeight;
      const max = currentMax === "none" ? "100dvh" : currentMax;
      host.style.setProperty(
        "min-height",
        `max(${min}, min(32rem, 85dvh, ${max}))`,
        originalPriority,
      );
    },
    restore() {
      if (originalValue) {
        host.style.setProperty("min-height", originalValue, originalPriority);
      } else host.style.removeProperty("min-height");
    },
  };
}

/** Explicit hosts can expand to fit Avo; other dialogs retain automatic wide-modal docking. */
export function findAvoModalDock(
  layers: Iterable<HTMLElement>,
  viewportWidth: number,
): AvoModalDock | null {
  const minWidth = viewportWidth * WIDE_MODAL_LAYER_RATIO;
  // Portals are appended in opening order; the newest dialog owns Avo.
  for (const layer of Array.from(layers).reverse()) {
    if (layer.hasAttribute("data-image-preview-dialog")) continue;

    const width = layer.getBoundingClientRect().width;
    if (
      !layer.hasAttribute("data-avo-dock") &&
      width < minWidth &&
      width < WIDE_MODAL_MIN_PX
    ) {
      continue;
    }

    return {
      host: layer,
      mode: viewportWidth < SIDE_DOCK_MIN_VIEWPORT ? "overlay" : "side",
    };
  }

  return null;
}
