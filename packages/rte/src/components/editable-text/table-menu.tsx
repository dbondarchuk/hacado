"use client";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { ToolbarButton } from "@hacado/ui/toolbar";
import { Table2 } from "lucide-react";
import { useState } from "react";
import { tableGrid } from "./table-grid";
import { replaceTableInHistory } from "./table-history";
import type { ToolbarPluginContext } from "./toolbar-context";
import type { EditableTextController } from "./use-editable-text-controller";

function cellAt(node: Node | null): HTMLTableCellElement | null {
  const element =
    node?.nodeType === 1 ? (node as Element) : node?.parentElement;

  return element?.closest<HTMLTableCellElement>("td,th") ?? null;
}

function emptyCell(doc: Document, header = false) {
  const cell = doc.createElement(header ? "th" : "td");
  cell.style.cssText =
    "border:1px solid hsl(var(--border));min-width:48px;padding:0.5rem 0.75rem;vertical-align:top;text-align:left";

  cell.innerHTML = "<p><br></p>";
  return cell;
}

export function useTableCommands(editor: EditableTextController) {
  const {
    ref,
    selectionRef,
    restoreEditorSelection,
    saveSelection,
    emit,
    setTableOpen,
  } = editor;

  const range = selectionRef.current;
  const cell = range && cellAt(range.startContainer);
  const table = cell?.closest<HTMLTableElement>("table") ?? null;
  const inTable = !!table && !!ref.current?.contains(table);
  const rows = table ? Array.from(table.rows) : [];
  const cells = table ? tableGrid(table) : [];
  const y = cell ? rows.indexOf(cell.parentElement as HTMLTableRowElement) : -1;
  const x = cell && y >= 0 ? (cells[y]?.indexOf(cell) ?? -1) : -1;
  let currentBorders: Record<string, { size?: number }> = {};
  try {
    currentBorders = JSON.parse(cell?.dataset.rteBorders ?? "{}");
  } catch {
    /* Ignore invalid pasted metadata. */
  }

  const borderChecked = (side: string) => {
    const sides = ["top", "right", "bottom", "left"];
    const active = (name: string) => currentBorders[name]?.size !== 0;
    if (side === "borderNone") return sides.every((name) => !active(name));
    if (side === "borderAll") return sides.every(active);

    return active(side.slice(6).toLowerCase());
  };

  const endCell = range && cellAt(range.endContainer);
  const endY = endCell
    ? rows.indexOf(endCell.parentElement as HTMLTableRowElement)
    : -1;

  const endX =
    endCell && endY >= 0 ? (cells[endY]?.indexOf(endCell) ?? -1) : -1;

  const left = Math.min(x, endX);
  const right = Math.max(
    x + (cell?.colSpan ?? 1) - 1,
    endX + (endCell?.colSpan ?? 1) - 1,
  );

  const top = Math.min(y, endY);
  const bottom = Math.max(
    y + (cell?.rowSpan ?? 1) - 1,
    endY + (endCell?.rowSpan ?? 1) - 1,
  );

  const selectedCells = new Set(
    cells.slice(top, bottom + 1).flatMap((row) => row.slice(left, right + 1)),
  );

  const mergeCells =
    !!endCell &&
    endCell.closest("table") === table &&
    left >= 0 &&
    top >= 0 &&
    selectedCells.size > 1 &&
    bottom < rows.length &&
    cells
      .slice(top, bottom + 1)
      .every((row) => row.slice(left, right + 1).length === right - left + 1) &&
    Array.from(selectedCells).every((selected) => {
      const row = rows.indexOf(selected.parentElement as HTMLTableRowElement);
      const col = cells[row]?.indexOf(selected) ?? -1;
      return (
        row >= top &&
        col >= left &&
        row + selected.rowSpan - 1 <= bottom &&
        col + selected.colSpan - 1 <= right
      );
    });

  const finish = (target?: HTMLElement | null) => {
    if (target?.isConnected) {
      const next = target.ownerDocument.createRange();
      next.selectNodeContents(target);
      next.collapse(true);
      selectionRef.current = next;
    }

    setTableOpen(false);
    restoreEditorSelection();
    emit();
    saveSelection();
  };

  const insert = (rowCount: number, colCount: number) => {
    const root = ref.current;
    if (!root || inTable) return;

    restoreEditorSelection();
    const doc = root.ownerDocument;
    const existing = new Set(root.querySelectorAll("table"));
    const created = doc.createElement("table");
    created.setAttribute("data-rte-table", "true");
    created.dataset.rteTableAlign = "center";
    created.style.cssText =
      "border-collapse:collapse;table-layout:fixed;width:max-content;margin-left:auto;margin-right:auto";

    const body = created.createTBody();
    for (let row = 0; row < rowCount; row++) {
      const tr = body.insertRow();
      for (let col = 0; col < colCount; col++) tr.appendChild(emptyCell(doc));
    }

    const wrapper = doc.createElement("div");
    wrapper.dataset.rteTableWrapper = "true";
    wrapper.style.maxWidth = "100%";
    wrapper.style.overflowX = "auto";
    wrapper.appendChild(created);
    doc.execCommand("insertHTML", false, `${wrapper.outerHTML}<p><br></p>`);
    const inserted = Array.from(
      root.querySelectorAll<HTMLTableElement>("table[data-rte-table]"),
    ).find((item) => !existing.has(item));

    if (inserted) {
      inserted.style.borderCollapse = "collapse";
      inserted.style.width = "max-content";
      finish(inserted.rows[0]?.cells[0]);
    } else {
      setTableOpen(false);
      emit();
      saveSelection();
    }
  };

  const modify = (action: string) => {
    if (!table || !cell || !inTable) return;

    const root = ref.current;
    if (!root) return;

    const clone = table.cloneNode(true) as HTMLTableElement;
    const fragment = table.ownerDocument.createDocumentFragment();
    fragment.appendChild(clone);
    const cloneRows = Array.from(clone.rows);
    const cloneCell = cloneRows[y]?.cells[cell.cellIndex];
    if (!cloneCell) return;

    const target = ((
      table: HTMLTableElement,
      cell: HTMLTableCellElement,
      rows: HTMLTableRowElement[],
      cells: HTMLTableCellElement[][],
    ) => {
      let target: HTMLElement | null = cell;
      const doc = table.ownerDocument;
      if (
        action === "alignLeft" ||
        action === "alignCenter" ||
        action === "alignRight"
      ) {
        const alignment = action.slice(5).toLowerCase();
        table.dataset.rteTableAlign = alignment;
        table.style.marginLeft = alignment === "left" ? "0" : "auto";
        table.style.marginRight = alignment === "right" ? "0" : "auto";
      } else if (action === "deleteTable") {
        const paragraph = doc.createElement("p");
        paragraph.innerHTML = "<br>";
        table.replaceWith(paragraph);
        target = paragraph;
      } else if (action === "headerCell") {
        const replacement = doc.createElement(
          cell.tagName === "TH" ? "td" : "th",
        );

        for (const attr of Array.from(cell.attributes)) {
          replacement.setAttribute(attr.name, attr.value);
        }

        while (cell.firstChild) replacement.appendChild(cell.firstChild);
        cell.replaceWith(replacement);
        target = replacement;
      } else if (action === "splitCell") {
        const colSpan = cell.colSpan,
          rowSpan = cell.rowSpan;

        cell.colSpan = 1;
        cell.rowSpan = 1;
        for (let dy = 0; dy < rowSpan; dy++) {
          const row = rows[y + dy];
          if (!row) continue;

          for (let dx = 0; dx < colSpan; dx++) {
            if (!dx && !dy) continue;

            const next = cells[y + dy]?.[x + colSpan];
            row.insertBefore(
              emptyCell(doc, cell.tagName === "TH"),
              next?.parentElement === row ? next : null,
            );
          }
        }
      } else if (action === "mergeCells" && mergeCells) {
        const first = cells[top][left];
        for (let row = top; row <= bottom; row++) {
          for (let col = left; col <= right; col++) {
            const other = cells[row][col];
            if (other === first) continue;

            while (other.firstChild) first.appendChild(other.firstChild);
            other.remove();
          }
        }

        first.colSpan = right - left + 1;
        first.rowSpan = bottom - top + 1;
        target = first;
      } else if (action.startsWith("border")) {
        let borders: Record<string, { size: number }> = {};
        try {
          borders = JSON.parse(cell.dataset.rteBorders ?? "{}");
        } catch {
          /* Ignore invalid pasted metadata. */
        }

        const sides = ["top", "right", "bottom", "left"] as const;
        for (const side of sides) {
          if (
            action === "borderNone" ||
            action === "borderAll" ||
            action === `border${side[0].toUpperCase()}${side.slice(1)}`
          ) {
            const size =
              action === "borderNone"
                ? 0
                : action === "borderAll"
                  ? 1
                  : borders[side]?.size === 0
                    ? 1
                    : 0;

            borders[side] = { size };
            cell.style.setProperty(
              `border-${side}`,
              size ? "1px solid hsl(var(--border))" : "none",
            );
          }
        }

        cell.dataset.rteBorders = JSON.stringify(borders);
      } else if (action === "rowBefore" || action === "rowAfter") {
        const index = y + (action === "rowAfter" ? 1 : 0);
        const row = table.insertRow(index);
        const width = Math.max(...cells.map((r) => r.length));
        const extended = new Set<HTMLTableCellElement>();
        for (let col = 0; col < width; col++) {
          const above = cells[index - 1]?.[col];
          const below = cells[index]?.[col];
          if (above && above === below) {
            if (!extended.has(above)) {
              above.rowSpan++;
              extended.add(above);
            }
          } else row.appendChild(emptyCell(doc));
        }

        target = row.cells[0] ?? cell;
      } else if (action === "deleteRow") {
        if (rows.length === 1) {
          const p = doc.createElement("p");
          p.innerHTML = "<br>";
          table.replaceWith(p);
          target = p;
        } else {
          const next = rows[y + 1];
          for (const current of new Set(cells[y])) {
            if (current.parentElement !== rows[y]) current.rowSpan--;
            else if (current.rowSpan > 1 && next) {
              const start = cells[y].indexOf(current);
              const before = Array.from(next.cells).find(
                (candidate) => cells[y + 1].indexOf(candidate) > start,
              );

              current.rowSpan--;
              next.insertBefore(current, before ?? null);
            }
          }

          table.deleteRow(y);
          const updated = tableGrid(table);
          target =
            updated[Math.min(y, table.rows.length - 1)]?.[x] ??
            updated[0]?.[0] ??
            null;
        }
      } else if (action === "columnBefore" || action === "columnAfter") {
        const index = x + (action === "columnAfter" ? cell.colSpan : 0);
        const extended = new Set<HTMLTableCellElement>();
        rows.forEach((row, rowIndex) => {
          const before = cells[rowIndex]?.[index - 1];
          const after = cells[rowIndex]?.[index];
          if (before && before === after) {
            if (!extended.has(before)) {
              before.colSpan++;
              extended.add(before);
            }
          } else {
            const next = Array.from(row.cells).find(
              (candidate) => cells[rowIndex].indexOf(candidate) >= index,
            );

            row.insertBefore(emptyCell(doc), next ?? null);
          }
        });

        const cols = table.querySelector("colgroup");
        if (cols) {
          const newColumn = doc.createElement("col");
          newColumn.style.width = "120px";
          cols.insertBefore(newColumn, cols.children[index] ?? null);
        }

        target = tableGrid(table)[y]?.[index] ?? cell;
      } else if (action === "deleteColumn") {
        if ((cells[y]?.length ?? 0) === 1) {
          const p = doc.createElement("p");
          p.innerHTML = "<br>";
          table.replaceWith(p);
          target = p;
        } else {
          for (const current of new Set(
            cells.map((row) => row[x]).filter(Boolean),
          )) {
            if (current.colSpan > 1) current.colSpan--;
            else current.remove();
          }

          table.querySelector("colgroup")?.children[x]?.remove();
          const updated = tableGrid(table);
          target =
            updated[y]?.[Math.min(x, updated[y].length - 1)] ??
            updated[0]?.[0] ??
            null;
        }
      }

      return target;
    })(clone, cloneCell, cloneRows, tableGrid(clone));

    const replacement = fragment.firstElementChild as HTMLElement | null;
    if (!replacement) return;

    const insertedTarget = replaceTableInHistory(
      root,
      table,
      replacement,
      target,
    );

    finish(insertedTarget);
  };

  return { table, cell, inTable, mergeCells, borderChecked, insert, modify };
}

export function TableMenu({ editor }: { editor: ToolbarPluginContext }) {
  const { t, portalElement, popupId, tableOpen, setTableOpen } = editor;
  const [size, setSize] = useState({ rows: 0, columns: 0 });
  const { cell, inTable, mergeCells, borderChecked, insert, modify } =
    useTableCommands(editor);

  return (
    <DropdownMenu modal={false} open={tableOpen} onOpenChange={setTableOpen}>
      <DropdownMenuTrigger asChild>
        <ToolbarButton
          size="sm"
          aria-label={t("rte.body.table")}
          tooltip={t("rte.body.table")}
        >
          <Table2 className="size-4" />
        </ToolbarButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        container={portalElement}
        data-rte-popup={popupId}
        style={{ zIndex: 70, maxHeight: "70vh", overflowY: "auto" }}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={inTable}>
            {t("rte.body.insertTable")}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            data-rte-popup={popupId}
            style={{ zIndex: 70 }}
          >
            <div
              role="grid"
              aria-label={t("rte.body.insertTable")}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(8, 16px)",
                gap: 2,
                padding: 4,
              }}
            >
              {Array.from({ length: 64 }, (_, i) => {
                const row = Math.floor(i / 8) + 1,
                  col = (i % 8) + 1;

                return (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${row} × ${col}`}
                    onMouseEnter={() => setSize({ rows: row, columns: col })}
                    onFocus={() => setSize({ rows: row, columns: col })}
                    onClick={() => insert(row, col)}
                    style={{
                      width: 16,
                      height: 16,
                      border: "1px solid currentColor",
                      background:
                        row <= size.rows && col <= size.columns
                          ? "hsl(var(--accent))"
                          : "transparent",
                    }}
                  />
                );
              })}
            </div>
            <div style={{ textAlign: "center" }}>
              {size.rows} × {size.columns}
            </div>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        {(
          [
            "rowBefore",
            "rowAfter",
            "deleteRow",
            "columnBefore",
            "columnAfter",
            "deleteColumn",
          ] as const
        ).map((action) => (
          <DropdownMenuItem
            key={action}
            disabled={!inTable}
            onSelect={() => modify(action)}
          >
            {t(`rte.body.${action}`)}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!mergeCells}
          onSelect={() => modify("mergeCells")}
        >
          {t("rte.body.mergeCells")}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={
            !inTable || !cell || (cell.colSpan === 1 && cell.rowSpan === 1)
          }
          onSelect={() => modify("splitCell")}
        >
          {t("rte.body.splitCell")}
        </DropdownMenuItem>
        <DropdownMenuCheckboxItem
          checked={cell?.tagName === "TH"}
          disabled={!inTable}
          onSelect={() => modify("headerCell")}
        >
          {t("rte.body.headerCell")}
        </DropdownMenuCheckboxItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={!inTable}>
            {t("rte.body.cellBorders")}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            data-rte-popup={popupId}
            style={{ zIndex: 70 }}
          >
            {(
              [
                "borderTop",
                "borderRight",
                "borderBottom",
                "borderLeft",
                "borderNone",
                "borderAll",
              ] as const
            ).map((side) => (
              <DropdownMenuCheckboxItem
                key={side}
                checked={borderChecked(side)}
                onSelect={() => modify(side)}
              >
                {t(`rte.body.${side}`)}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!inTable}
          onSelect={() => modify("deleteTable")}
        >
          {t("rte.body.deleteTable")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
