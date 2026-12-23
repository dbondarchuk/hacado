"use client";

import React, { useEffect, useRef, useState } from "react";
import { startTableResize, tableResizeCell } from "./table-interaction";
import type { EditableTextController } from "./use-editable-text-controller";

type HoveredCell = {
  cell: HTMLTableCellElement;
  top: number;
  left: number;
  width: number;
  height: number;
};

function measureCell(
  root: HTMLElement,
  cell: HTMLTableCellElement,
): HoveredCell | null {
  const wrapper = root.parentElement;
  if (!wrapper || !root.contains(cell)) return null;

  const rect = cell.getBoundingClientRect();
  const container = wrapper.getBoundingClientRect();
  const scaleX = container.width / wrapper.offsetWidth || 1;
  const scaleY = container.height / wrapper.offsetHeight || 1;
  return {
    cell,
    top: (rect.top - container.top) / scaleY,
    left: (rect.left - container.left) / scaleX,
    width: rect.width / scaleX,
    height: rect.height / scaleY,
  };
}

/** Resize controls live outside contentEditable so they never become document content. */
export function TableResizeHandles({
  editor,
}: {
  editor: EditableTextController;
}) {
  const { ref, inline, disabled, emit, t } = editor;
  const [hovered, setHovered] = useState<HoveredCell | null>(null);
  const columnHandleRef = useRef<HTMLButtonElement>(null);
  const rowHandleRef = useRef<HTMLButtonElement>(null);
  const resizingRef = useRef(false);

  useEffect(() => {
    const root = ref.current;
    const wrapper = root?.parentElement;
    const view = root?.ownerDocument.defaultView;
    if (!root || !wrapper || !view || inline || disabled) return;

    const position = (cell: HTMLTableCellElement) => {
      const next = measureCell(root, cell);
      if (!next) {
        setHovered(null);
        return;
      }

      setHovered((previous) =>
        previous &&
        previous.cell === cell &&
        previous.top === next.top &&
        previous.left === next.left &&
        previous.width === next.width &&
        previous.height === next.height
          ? previous
          : next,
      );
    };

    let current: HTMLTableCellElement | null = null;
    const move = (event: Event) => {
      const resizing = tableResizeCell(root);
      if (resizingRef.current || resizing) {
        current = resizing ?? current;
        if (current) position(current);
        return;
      }

      const target = event.target as Element;
      const cell = target.closest?.<HTMLTableCellElement>("td,th");
      if (
        cell &&
        cell.closest("table[data-rte-table]") &&
        root.contains(cell)
      ) {
        current = cell;
        position(cell);
      } else {
        current = null;
        setHovered(null);
      }
    };

    const clear = () => {
      if (resizingRef.current || tableResizeCell(root)) return;

      current = null;
      setHovered(null);
    };

    const update = () => {
      if (current) position(current);
    };

    let dragFrame = 0;
    const trackDrag = () => {
      const cell = tableResizeCell(root);
      if (!cell || dragFrame) return;

      current = cell;
      dragFrame = view.requestAnimationFrame(() => {
        dragFrame = 0;
        if (tableResizeCell(root) === cell) position(cell);
      });
    };

    root.addEventListener("pointermove", move);
    view.addEventListener("pointermove", trackDrag);
    wrapper.addEventListener("pointerleave", clear);
    view.addEventListener("scroll", update, true);
    view.addEventListener("resize", update);
    return () => {
      root.removeEventListener("pointermove", move);
      view.removeEventListener("pointermove", trackDrag);
      if (dragFrame) view.cancelAnimationFrame(dragFrame);
      wrapper.removeEventListener("pointerleave", clear);
      view.removeEventListener("scroll", update, true);
      view.removeEventListener("resize", update);
    };
  }, [ref, inline, disabled]);

  if (!hovered || inline || disabled) return null;

  const start = (
    event: React.PointerEvent<HTMLButtonElement>,
    axis: "column" | "row",
  ) => {
    const root = ref.current;
    if (!root || !root.contains(hovered.cell)) return;

    event.preventDefault();
    event.stopPropagation();
    resizingRef.current = true;
    startTableResize(
      root,
      hovered.cell,
      axis,
      event.clientX,
      event.clientY,
      emit,
    );

    const view = root.ownerDocument.defaultView;
    const finish = () => {
      resizingRef.current = false;
      setHovered(null);
      view?.removeEventListener("pointerup", finish);
      view?.removeEventListener("pointercancel", finish);
    };

    view?.addEventListener("pointerup", finish);
    view?.addEventListener("pointercancel", finish);
  };

  const keyResize = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    axis: "column" | "row",
  ) => {
    const direction =
      axis === "column"
        ? event.key === "ArrowRight"
          ? 1
          : event.key === "ArrowLeft"
            ? -1
            : 0
        : event.key === "ArrowDown"
          ? 1
          : event.key === "ArrowUp"
            ? -1
            : 0;

    if (!direction || !ref.current || !ref.current.contains(hovered.cell)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    const root = ref.current;
    startTableResize(
      root,
      hovered.cell,
      axis,
      0,
      0,
      emit,
      direction * (event.shiftKey ? 10 : 1),
    );

    const selection = root.ownerDocument.getSelection();
    const anchor = selection?.anchorNode;
    const element =
      anchor?.nodeType === 1 ? (anchor as Element) : anchor?.parentElement;

    const nextCell = element?.closest<HTMLTableCellElement>("td,th");
    const next = nextCell && measureCell(root, nextCell);
    if (!next) {
      setHovered(null);
      return;
    }

    setHovered(next);
    root.ownerDocument.defaultView?.requestAnimationFrame(() => {
      if (root.ownerDocument.activeElement === root) {
        (axis === "column" ? columnHandleRef : rowHandleRef).current?.focus({
          preventScroll: true,
        });
      }
    });
  };

  return (
    <div
      aria-hidden={false}
      contentEditable={false}
      style={{
        position: "absolute",
        top: hovered.top,
        left: hovered.left,
        width: hovered.width,
        height: hovered.height,
        pointerEvents: "none",
        zIndex: 2,
      }}
    >
      <button
        ref={columnHandleRef}
        type="button"
        aria-label={t("rte.body.resizeColumn")}
        onPointerDown={(event) => start(event, "column")}
        onKeyDown={(event) => keyResize(event, "column")}
        style={{
          position: "absolute",
          top: 0,
          right: -4,
          height: "100%",
          width: 8,
          border: 0,
          padding: 0,
          outline: "none",
          background: "transparent",
          cursor: "col-resize",
          pointerEvents: "auto",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            display: "block",
            width: 2,
            height: "100%",
            margin: "auto",
            background: "hsl(var(--primary) / 0.55)",
            pointerEvents: "none",
          }}
        />
      </button>
      <button
        ref={rowHandleRef}
        type="button"
        aria-label={t("rte.body.resizeRow")}
        onPointerDown={(event) => start(event, "row")}
        onKeyDown={(event) => keyResize(event, "row")}
        style={{
          position: "absolute",
          bottom: -4,
          left: 0,
          width: "100%",
          height: 8,
          border: 0,
          padding: 0,
          outline: "none",
          background: "transparent",
          cursor: "row-resize",
          pointerEvents: "auto",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            display: "block",
            height: 2,
            width: "100%",
            background: "hsl(var(--primary) / 0.55)",
            pointerEvents: "none",
          }}
        />
      </button>
    </div>
  );
}
