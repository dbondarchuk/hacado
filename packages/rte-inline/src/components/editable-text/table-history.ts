/** Replace a table through the browser editing transaction so its history stays
 * ordered with typing and other native editor commands. */
export function replaceTableInHistory(
  root: HTMLElement,
  original: HTMLTableElement,
  replacement: HTMLElement,
  target: HTMLElement | null,
): HTMLElement | null {
  const parent = original.parentNode;
  if (!parent || !root.contains(original)) return null;

  const index = Array.prototype.indexOf.call(
    parent.childNodes,
    original,
  ) as number;

  const path: number[] = [];
  let node: Node | null = target;
  while (node && node !== replacement) {
    const parentNode: Node | null = node.parentNode;
    if (!parentNode) break;

    path.unshift(
      Array.prototype.indexOf.call(parentNode.childNodes, node) as number,
    );

    node = parentNode;
  }

  const targetInReplacement = node === replacement;
  const doc = root.ownerDocument;
  const range = doc.createRange();
  range.selectNode(original);
  root.focus({ preventScroll: true });
  const selection = doc.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  const inserted = doc.execCommand("insertHTML", false, replacement.outerHTML);
  if (!inserted) {
    // Keep the edit usable in browsers without insertHTML support.
    original.replaceWith(replacement);
  }

  let result: Node | null = parent.childNodes[index] ?? null;
  if (!inserted) result = replacement;
  if (targetInReplacement) {
    for (const childIndex of path) {
      result = result?.childNodes[childIndex] ?? null;
    }
  }

  return result?.nodeType === 1
    ? (result as HTMLElement)
    : (result?.parentElement ?? null);
}
