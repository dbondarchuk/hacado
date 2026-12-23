export type ToolbarLayoutGroup = {
  items: readonly { key: string; width: number | undefined }[];
  gap: number;
  separator: number;
};

export function fitToolbarItems(
  groups: readonly ToolbarLayoutGroup[],
  baseWidth: number,
  groupGap: number,
  availableWidth: number,
) {
  let width = baseWidth;
  let full = false;
  const hidden: string[] = [];
  for (const group of groups) {
    let count = 0;
    for (const item of group.items) {
      if (item.width === undefined) continue;

      const extra =
        item.width + (count ? group.gap : groupGap + group.separator);

      if (full || width + extra > availableWidth) {
        full = true;
        hidden.push(item.key);
      } else {
        width += extra;
        count++;
      }
    }
  }

  return { hidden, width };
}

export function clampToolbarOffset(
  center: number,
  width: number,
  viewportLeft: number,
  viewportWidth: number,
  margin = 8,
) {
  const available = Math.max(0, viewportWidth - 2 * margin);
  const halfWidth = Math.min(width, available) / 2;
  const left = viewportLeft + margin + halfWidth;
  const right = viewportLeft + viewportWidth - margin - halfWidth;
  return Math.max(left, Math.min(center, right)) - center;
}

/** Keep a floating toolbar clear of an overlapping fixed toolbar when possible. */
export function avoidFixedToolbar(input: {
  top: number;
  left: number;
  width: number;
  height: number;
  belowTop: number;
  minTop: number;
  maxTop: number;
  fixed:
    | { top: number; right: number; bottom: number; left: number }
    | undefined;
}) {
  const { top, left, width, height, fixed, minTop, maxTop } = input;
  if (
    !fixed ||
    left >= fixed.right ||
    left + width <= fixed.left ||
    top >= fixed.bottom + 4 ||
    top + height <= fixed.top - 4
  ) {
    return top;
  }

  const below = Math.max(input.belowTop, fixed.bottom + 4);
  const above = fixed.top - height - 4;
  return below <= maxTop ? below : above >= minTop ? above : below;
}
