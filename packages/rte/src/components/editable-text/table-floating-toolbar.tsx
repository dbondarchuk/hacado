"use client";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { ToolbarButton, ToolbarGroup } from "@hacado/ui/toolbar";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Columns3,
  Combine,
  Grid2X2,
  Rows3,
  SquareSplitHorizontal,
  Trash2,
  X,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { clampToolbarOffset } from "../../lib/toolbar-layout";
import { FloatingToolbarSurface } from "../floating-toolbar-surface";
import { useTableCommands } from "./table-menu";
import type { EditableTextController } from "./use-editable-text-controller";

type Position = { top: number; left: number };

function DeleteRowIcon({ className }: { className?: string }) {
  return (
    <span
      className={className}
      style={{ position: "relative", display: "inline-flex", flexShrink: 0 }}
      aria-hidden="true"
    >
      <Rows3 size={16} />
      <X
        size={10}
        strokeWidth={2.5}
        style={{
          position: "absolute",
          right: -3,
          bottom: -3,
          width: 10,
          height: 10,
          background: "hsl(var(--popover))",
          borderRadius: 2,
        }}
      />
    </span>
  );
}

function DeleteColumnIcon({ className }: { className?: string }) {
  return (
    <span
      className={className}
      style={{ position: "relative", display: "inline-flex", flexShrink: 0 }}
      aria-hidden="true"
    >
      <Columns3 size={16} />
      <X
        size={10}
        strokeWidth={2.5}
        style={{
          position: "absolute",
          right: -3,
          bottom: -3,
          width: 10,
          height: 10,
          background: "hsl(var(--popover))",
          borderRadius: 2,
        }}
      />
    </span>
  );
}

export function TableFloatingToolbar({
  editor,
}: {
  editor: EditableTextController;
}) {
  const {
    ref,
    inline,
    disabled,
    portalElement,
    popupId,
    t,
    variant,
    toolbarRef,
    tableBordersOpen,
    setTableBordersOpen,
  } = editor;

  const toolbar = useRef<HTMLDivElement>(null);
  const [activeTable, setActiveTable] = useState<HTMLTableElement | null>(null);
  const [alignmentOpen, setAlignmentOpen] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const { table, cell, mergeCells, borderChecked, modify } =
    useTableCommands(editor);

  useEffect(() => {
    const root = ref.current;
    const document = root?.ownerDocument;
    if (!root || !document || inline || disabled) return;

    const sync = () => {
      const selection = document.getSelection();
      const anchor = selection?.anchorNode;
      const element =
        anchor?.nodeType === 1 ? (anchor as Element) : anchor?.parentElement;

      const next =
        element?.closest<HTMLTableElement>("table[data-rte-table]") ?? null;

      const focused =
        root.contains(document.activeElement) ||
        tableBordersOpen ||
        alignmentOpen ||
        !!toolbar.current?.contains(document.activeElement);

      setActiveTable(next && root.contains(next) && focused ? next : null);
    };

    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      const element =
        target.nodeType === 1 ? (target as Element) : target.parentElement;

      if (
        toolbar.current?.contains(target) ||
        toolbarRef.current?.contains(target) ||
        element?.closest(`[data-rte-popup="${popupId}"]`) ||
        element?.closest(`[data-rte-table-borders="${popupId}"]`)
      ) {
        return;
      }

      if (!activeTable?.contains(target)) {
        setActiveTable(null);
        setTableBordersOpen(false);
        setAlignmentOpen(false);
      }
    };

    document.addEventListener("selectionchange", sync);
    const docs = new Set(
      [document, portalElement?.ownerDocument].filter(
        (doc): doc is Document => !!doc,
      ),
    );

    docs.forEach((doc) => doc.addEventListener("pointerdown", dismiss, true));
    sync();
    return () => {
      document.removeEventListener("selectionchange", sync);
      docs.forEach((doc) =>
        doc.removeEventListener("pointerdown", dismiss, true),
      );
    };
  }, [
    ref,
    inline,
    disabled,
    portalElement,
    popupId,
    tableBordersOpen,
    alignmentOpen,
    toolbarRef,
    activeTable,
    setTableBordersOpen,
  ]);

  useEffect(() => {
    const root = ref.current;
    const wrapper = root?.parentElement;
    const view = root?.ownerDocument.defaultView;
    if (
      !root ||
      !wrapper ||
      !view ||
      !activeTable ||
      !root.contains(activeTable)
    ) {
      setPosition(null);
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      if (!root.contains(activeTable)) {
        setActiveTable(null);
        return;
      }

      const rect = activeTable.getBoundingClientRect();
      const clip =
        activeTable
          .closest<HTMLElement>("[data-rte-table-wrapper]")
          ?.getBoundingClientRect() ?? rect;

      const left = Math.max(rect.left, clip.left, 0);
      const right = Math.min(rect.right, clip.right, view.innerWidth);
      if (right <= left || rect.bottom < 0 || rect.top > view.innerHeight) {
        setPosition(null);
        return;
      }

      let top: number, center: number;
      if (portalElement) {
        const hostRect = portalElement.getBoundingClientRect();
        const iframe = view.frameElement as HTMLElement | null;
        const frameRect = iframe?.getBoundingClientRect();
        const sx =
          iframe && frameRect ? frameRect.width / iframe.offsetWidth || 1 : 1;

        const sy =
          iframe && frameRect ? frameRect.height / iframe.offsetHeight || 1 : 1;

        top =
          (frameRect?.top ?? 0) +
          (rect.bottom + (iframe?.clientTop ?? 0)) * sy -
          hostRect.top +
          6;

        center =
          (frameRect?.left ?? 0) +
          ((left + right) / 2 + (iframe?.clientLeft ?? 0)) * sx -
          hostRect.left;
      } else {
        const outer = wrapper.getBoundingClientRect();
        const sx = outer.width / wrapper.offsetWidth || 1;
        const sy = outer.height / wrapper.offsetHeight || 1;
        top = (rect.bottom - outer.top) / sy + 6;
        center = ((left + right) / 2 - outer.left) / sx;
      }

      const host = portalElement ?? wrapper;
      const hostRect = host.getBoundingClientRect();
      const targetView = host.ownerDocument.defaultView;
      const viewportWidth =
        targetView?.visualViewport?.width ?? targetView?.innerWidth ?? 320;

      const width = Math.min(
        toolbar.current?.getBoundingClientRect().width ?? 300,
        Math.max(0, viewportWidth - 16),
      );

      const viewportLeft = targetView?.visualViewport?.offsetLeft ?? 0;
      const scale = portalElement ? 1 : hostRect.width / host.offsetWidth || 1;
      const pageCenter = hostRect.left + center * scale;
      center +=
        clampToolbarOffset(pageCenter, width, viewportLeft, viewportWidth) /
        scale;

      setPosition((old) =>
        old &&
        Math.abs(old.top - top) < 0.1 &&
        Math.abs(old.left - center) < 0.1
          ? old
          : { top, left: center },
      );
    };

    const schedule = () => {
      if (!frame) frame = view.requestAnimationFrame(update);
    };

    const observer = view.ResizeObserver
      ? new view.ResizeObserver(schedule)
      : null;

    observer?.observe(activeTable);
    observer?.observe(wrapper);
    const hostView = portalElement?.ownerDocument.defaultView;
    view.addEventListener("scroll", schedule, true);
    view.addEventListener("resize", schedule);
    if (hostView && hostView !== view) {
      hostView.addEventListener("scroll", schedule, true);
      hostView.addEventListener("resize", schedule);
    }

    update();
    return () => {
      if (frame) view.cancelAnimationFrame(frame);
      observer?.disconnect();
      view.removeEventListener("scroll", schedule, true);
      view.removeEventListener("resize", schedule);
      if (hostView && hostView !== view) {
        hostView.removeEventListener("scroll", schedule, true);
        hostView.removeEventListener("resize", schedule);
      }
    };
  }, [ref, activeTable, portalElement]);

  if (
    inline ||
    disabled ||
    !activeTable ||
    !position ||
    table !== activeTable ||
    !cell
  ) {
    return null;
  }

  const iconButton = (
    action: string,
    label: string,
    Icon: React.ElementType,
  ) => (
    <ToolbarButton
      key={action}
      size="sm"
      aria-label={label}
      tooltip={label}
      onClick={() => modify(action)}
    >
      <Icon className="size-4" />
    </ToolbarButton>
  );

  const currentAlignment =
    activeTable.dataset.rteTableAlign ||
    (activeTable.style.marginLeft && activeTable.style.marginLeft !== "auto"
      ? "left"
      : "center");

  const AlignmentIcon =
    currentAlignment === "left"
      ? AlignLeft
      : currentAlignment === "right"
        ? AlignRight
        : AlignCenter;

  const ui = (
    <FloatingToolbarSurface
      ref={toolbar}
      data-rte-popup={popupId}
      data-rte-table-toolbar="true"
      className="pointer-events-auto absolute z-[60] -translate-x-1/2"
      style={{
        top: position.top,
        left: position.left,
        maxWidth: "calc(100vw - 16px)",
        overflowX: "auto",
      }}
      onMouseDown={(event) => {
        if ((event.target as HTMLElement).closest("button")) {
          event.preventDefault();
        }
      }}
    >
      <ToolbarGroup>
        {mergeCells &&
          iconButton("mergeCells", t("rte.body.mergeCells"), Combine)}
        {(cell.colSpan > 1 || cell.rowSpan > 1) &&
          iconButton(
            "splitCell",
            t("rte.body.splitCell"),
            SquareSplitHorizontal,
          )}
        <DropdownMenu
          modal={false}
          open={tableBordersOpen}
          onOpenChange={setTableBordersOpen}
        >
          <DropdownMenuTrigger asChild>
            <ToolbarButton
              size="sm"
              aria-label={t("rte.body.cellBorders")}
              tooltip={t("rte.body.cellBorders")}
            >
              <Grid2X2 className="size-4" />
            </ToolbarButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            container={portalElement}
            data-rte-popup={popupId}
            data-rte-table-borders={popupId}
            style={{ zIndex: 70, maxHeight: "70vh", overflowY: "auto" }}
            onCloseAutoFocus={(event) => event.preventDefault()}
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
                onSelect={() => {
                  setTableBordersOpen(false);
                  modify(side);
                }}
              >
                {t(`rte.body.${side}`)}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {variant !== "markdown" && (
          <DropdownMenu
            modal={false}
            open={alignmentOpen}
            onOpenChange={setAlignmentOpen}
          >
            <DropdownMenuTrigger asChild>
              <ToolbarButton
                size="sm"
                aria-label={t("rte.body.alignment")}
                tooltip={t("rte.body.alignment")}
              >
                <AlignmentIcon className="size-4" />
              </ToolbarButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              container={portalElement}
              data-rte-popup={popupId}
              style={{ zIndex: 70 }}
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              {(
                [
                  ["left", AlignLeft, t("rte.body.alignLeft")],
                  ["center", AlignCenter, t("rte.body.alignCenter")],
                  ["right", AlignRight, t("rte.body.alignRight")],
                ] as const
              ).map(([alignment, Icon, label]) => (
                <DropdownMenuCheckboxItem
                  key={alignment}
                  checked={currentAlignment === alignment}
                  onSelect={() => {
                    setAlignmentOpen(false);
                    modify(
                      `align${alignment[0].toUpperCase()}${alignment.slice(1)}`,
                    );
                  }}
                >
                  <Icon className="mr-2 size-4" />
                  {label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {iconButton("deleteTable", t("rte.body.deleteTable"), Trash2)}
      </ToolbarGroup>
      <ToolbarGroup>
        {iconButton("rowBefore", t("rte.body.rowBefore"), ArrowUp)}
        {iconButton("rowAfter", t("rte.body.rowAfter"), ArrowDown)}
        {iconButton("deleteRow", t("rte.body.deleteRow"), DeleteRowIcon)}
      </ToolbarGroup>
      <ToolbarGroup>
        {iconButton("columnBefore", t("rte.body.columnBefore"), ArrowLeft)}
        {iconButton("columnAfter", t("rte.body.columnAfter"), ArrowRight)}
        {iconButton(
          "deleteColumn",
          t("rte.body.deleteColumn"),
          DeleteColumnIcon,
        )}
      </ToolbarGroup>
    </FloatingToolbarSurface>
  );

  return portalElement ? createPortal(ui, portalElement) : ui;
}
