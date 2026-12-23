import type React from "react";
import { tableGrid } from "./table-grid";
import { replaceTableInHistory } from "./table-history";

const activeResizes = new WeakMap<HTMLElement, HTMLTableCellElement>();

export function tableResizeCell(root: HTMLElement) {
  return activeResizes.get(root) ?? null;
}

/** Resize a column or row by dragging the corresponding cell edge. */
export function resizeTable(
  event: React.PointerEvent<HTMLElement>,
  emit: () => void,
) {
  if (event.button !== 0) return;

  const root = event.currentTarget;
  const target = event.target as HTMLElement;
  const cell = target.closest<HTMLTableCellElement>("td,th");
  const table = cell?.closest<HTMLTableElement>("table[data-rte-table]");
  if (!cell || !table) return;

  const rect = cell.getBoundingClientRect();
  const column = Math.abs(event.clientX - rect.right) <= 4;
  const row = !column && Math.abs(event.clientY - rect.bottom) <= 4;
  if (!column && !row) return;

  event.preventDefault();
  startTableResize(
    root,
    cell,
    column ? "column" : "row",
    event.clientX,
    event.clientY,
    emit,
  );
}

export function startTableResize(
  root: HTMLElement,
  cell: HTMLTableCellElement,
  axis: "column" | "row",
  clientX: number,
  clientY: number,
  emit: () => void,
  keyboardDelta?: number,
) {
  const table = cell.closest<HTMLTableElement>("table[data-rte-table]");
  if (!table || !root.contains(table)) return;

  const column = axis === "column";
  const rect = cell.getBoundingClientRect();
  const scaleX = rect.width / cell.offsetWidth || 1;
  const scaleY = rect.height / cell.offsetHeight || 1;
  const doc = cell.ownerDocument;
  const view = doc.defaultView;
  if (!view) return;

  const start = column ? clientX : clientY;
  const originRow = (cell.parentElement as HTMLTableRowElement).rowIndex;
  const rowElement =
    table.rows[Math.min(originRow + cell.rowSpan - 1, table.rows.length - 1)];

  let initial = rowElement.getBoundingClientRect().height / scaleY;

  let col: HTMLTableColElement | undefined;
  let createdGroup: HTMLTableColElement | undefined;
  let originalColStyle: string | null = null;
  const originalRowStyle = rowElement.getAttribute("style");
  if (column) {
    let group = table.querySelector<HTMLTableColElement>(":scope > colgroup");
    if (!group) {
      group = doc.createElement("colgroup");
      createdGroup = group;
      const first = table.rows[0];
      for (const current of Array.from(first.cells)) {
        for (let i = 0; i < current.colSpan; i++) {
          const item = doc.createElement("col");
          item.style.width = `${current.getBoundingClientRect().width / scaleX / current.colSpan}px`;
          group.appendChild(item);
        }
      }

      table.insertBefore(group, table.firstChild);
    }

    const positions = tableGrid(table);
    const index = positions[originRow].indexOf(cell) + cell.colSpan - 1;
    col = group.children[index] as HTMLTableColElement | undefined;
    if (!col) {
      createdGroup?.remove();
      return;
    }

    originalColStyle = col.getAttribute("style");
    initial =
      Number.parseFloat(col.style.width) || rect.width / scaleX / cell.colSpan;
  }

  let changed = false;
  const move = (e: { clientX: number; clientY: number }) => {
    const size = Math.max(
      column ? 48 : 24,
      initial +
        ((column ? e.clientX : e.clientY) - start) / (column ? scaleX : scaleY),
    );

    changed = Math.abs(size - initial) > 0.01;
    if (column && col) col.style.width = `${size}px`;
    else rowElement.style.height = `${size}px`;
  };

  const restorePreview = () => {
    if (createdGroup) createdGroup.remove();
    else if (col) {
      if (originalColStyle === null) col.removeAttribute("style");
      else col.setAttribute("style", originalColStyle);
    }

    if (originalRowStyle === null) rowElement.removeAttribute("style");
    else rowElement.setAttribute("style", originalRowStyle);
  };

  const up = (event: { type: string }) => {
    activeResizes.delete(root);
    view.removeEventListener("pointermove", move);
    view.removeEventListener("pointerup", up);
    view.removeEventListener("pointercancel", up);
    if (!changed || !table.isConnected || event.type === "pointercancel") {
      restorePreview();
      return;
    }

    const replacement = table.cloneNode(true) as HTMLTableElement;
    const nextCell = replacement.rows[originRow]?.cells[cell.cellIndex] ?? null;
    restorePreview();
    const inserted = replaceTableInHistory(root, table, replacement, nextCell);
    if (inserted) {
      const range = doc.createRange();
      range.selectNodeContents(inserted);
      range.collapse(true);
      const selection = doc.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }

    emit();
  };

  activeResizes.set(root, cell);
  if (keyboardDelta !== undefined) {
    move({
      clientX: clientX + (column ? keyboardDelta * scaleX : 0),
      clientY: clientY + (column ? 0 : keyboardDelta * scaleY),
    });

    up({ type: "pointerup" });
    return;
  }

  view.addEventListener("pointermove", move);
  view.addEventListener("pointerup", up);
  view.addEventListener("pointercancel", up);
}

/** Move between cells with Tab, adding a row at the end of a simple table. */
export function tableTab(
  event: React.KeyboardEvent<HTMLElement>,
  emit: () => void,
): boolean {
  if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) {
    return false;
  }

  const root = event.currentTarget;
  const selection = root.ownerDocument.getSelection();
  const node = selection?.anchorNode;
  const element =
    node?.nodeType === 1 ? (node as Element) : node?.parentElement;

  const cell = element?.closest<HTMLTableCellElement>("td,th");
  const table = cell?.closest<HTMLTableElement>("table[data-rte-table]");
  if (!cell || !table || !root.contains(table)) return false;

  const cells = Array.from(
    table.querySelectorAll<HTMLTableCellElement>("td,th"),
  ).filter((item) => item.closest("table") === table);

  const index = cells.indexOf(cell);
  let next: HTMLTableCellElement | undefined =
    cells[index + (event.shiftKey ? -1 : 1)];

  if (
    !next &&
    !event.shiftKey &&
    Array.from(table.rows).every((row) =>
      Array.from(row.cells).every(
        (item) => item.colSpan === 1 && item.rowSpan === 1,
      ),
    )
  ) {
    event.preventDefault();
    const replacement = table.cloneNode(true) as HTMLTableElement;
    const row = replacement.insertRow();
    for (const previous of Array.from(replacement.rows[0].cells)) {
      const item = root.ownerDocument.createElement("td");
      item.style.cssText = previous.style.cssText;
      item.innerHTML = "<p><br></p>";
      row.appendChild(item);
    }

    next =
      (replaceTableInHistory(
        root,
        table,
        replacement,
        row.cells[0],
      ) as HTMLTableCellElement | null) ?? undefined;

    emit();
  }

  if (!next) return false;

  event.preventDefault();
  const range = root.ownerDocument.createRange();
  range.selectNodeContents(next);
  range.collapse(true);
  selection?.removeAllRanges();
  selection?.addRange(range);
  return true;
}
