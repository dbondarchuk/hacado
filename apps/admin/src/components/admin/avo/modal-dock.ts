const WIDE_MODAL_LAYER_RATIO = 0.7;
const WIDE_MODAL_MIN_PX = 960;
const SIDE_DOCK_MIN_VIEWPORT = 768;

export type AvoModalDock = {
  host: HTMLElement;
  mode: "side" | "overlay";
};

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
    )
      continue;

    return {
      host: layer,
      mode: viewportWidth < SIDE_DOCK_MIN_VIEWPORT ? "overlay" : "side",
    };
  }

  return null;
}
