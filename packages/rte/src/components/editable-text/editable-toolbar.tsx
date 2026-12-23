"use client";

import { ToolbarGroup } from "@hacado/ui/toolbar";
import React from "react";
import { toolbarLayoutGroups } from "../../lib/toolbar-feature-layout";
import { FloatingToolbarSurface } from "../floating-toolbar-surface";

import type { EditableTextController } from "./use-editable-text-controller";

import { MoreOptions } from "./more-options";
import { createToolbarPluginContext } from "./toolbar-context";
import { toolbarFeatures } from "./toolbar-plugins";

export function EditableToolbar({
  editor,
  contextMenu = false,
  fixed = false,
}: {
  editor: EditableTextController;
  contextMenu?: boolean;
  fixed?: boolean;
}) {
  const inactiveFontSizeTriggerRef = React.useRef<HTMLButtonElement>(null);
  const contextGroupRefs = React.useRef<Record<string, HTMLDivElement | null>>(
    {},
  );

  const contextItemRefs = React.useRef<Record<string, HTMLSpanElement | null>>(
    {},
  );

  const contextMoreRef = React.useRef<HTMLDivElement>(null);
  const groupRefCallbacks = React.useRef<
    Record<string, (node: HTMLDivElement | null) => void>
  >({});

  const itemRefCallbacks = React.useRef<
    Record<string, (node: HTMLSpanElement | null) => void>
  >({});

  const {
    toolbarPosition,
    fixedToolbar,
    activeToolbar,
    t,
    active,
    selectedAlignments,
    caretToolbar,
    inline,
    variant,
    markdownTableCell,
    blockType,
  } = editor;

  if (!toolbarPosition && !fixed) return null;

  const layout = fixed
    ? editor.fixedToolbarLayout
    : contextMenu && fixedToolbar
      ? {
          ...editor,
          overflowItems: editor.fixedToolbarLayout.overflowItems,
          toolbarGroupRefs: contextGroupRefs,
          toolbarItemRefs: contextItemRefs,
          moreGroupRef: contextMoreRef,
        }
      : editor;

  const {
    overflowItems,
    setToolbarRef,
    toolbarOffsetY,
    toolbarOffset,
    toolbarGroupRefs,
    toolbarItemRefs,
  } = layout;

  const isActive =
    !fixedToolbar || activeToolbar === (fixed ? "fixed" : "floating");

  const context = createToolbarPluginContext({
    ...editor,
    caretToolbar: fixed ? false : editor.caretToolbar,
    moreGroupRef: layout.moreGroupRef,
    fontSizeTriggerRef: isActive
      ? editor.fontSizeTriggerRef
      : inactiveFontSizeTriggerRef,
    moreOpen: isActive && editor.moreOpen,
    blockMenuOpen: isActive && editor.blockMenuOpen,
    listStyleOpen: isActive && editor.listStyleOpen,
    alignMenuOpen: isActive && editor.alignMenuOpen,
    linkOpen: isActive && editor.linkOpen,
    imageOpen: isActive && !editor.selectedImage && editor.imageOpen,
    imageAssetOpen: isActive && !editor.selectedImage && editor.imageAssetOpen,
    pageSelectorOpen: isActive && editor.pageSelectorOpen,
    tableOpen: isActive && editor.tableOpen,
    tableBordersOpen: isActive && editor.tableBordersOpen,
    openPicker: isActive ? editor.openPicker : null,
    openFontMenu: isActive ? editor.openFontMenu : null,
  });

  const availableGroups = toolbarLayoutGroups({
    inline,
    caretToolbar: fixed ? false : caretToolbar,
    blockType,
    variant,
    markdownTableCell,
  }).map((layout) => {
    const group = toolbarFeatures[layout.key](context);
    return {
      ...group,
      items: group.items.filter((item) => layout.items.includes(item.key)),
    };
  });

  const visibleGroups = availableGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => item.content && !overflowItems.includes(item.key),
      ),
    }))
    .filter((group) => group.items.length);

  const hiddenGroups = availableGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => item.content && overflowItems.includes(item.key),
      ),
    }))
    .filter((group) => group.items.length);

  const overflowLabels: Record<string, string> = {
    undo: t("rte.toolbar.undo"),
    redo: t("rte.toolbar.redo"),
    paragraph: t("rte.body.paragraph"),
    listStyle: t("rte.body.listStyle"),
    fontSize: t("rte.plugins.fontSize.toolbar"),
    fontFamily: t("rte.plugins.fontFamily.toolbar"),
    fontWeight: t("rte.plugins.fontWeight.toolbar"),
    textColor: t("rte.plugins.color.toolbar"),
    highlightColor: t("rte.plugins.backgroundColor.toolbar"),
    bold: t("rte.plugins.bold.label"),
    italic: t("rte.plugins.italic.label"),
    underline: t("rte.plugins.underline.label"),
    inlineCode: t("rte.body.inlineCode"),
    link: t("rte.body.link"),
    image: t("rte.body.image"),
    table: t("rte.body.table"),
    alignment: t("rte.body.alignment"),
  };

  const overflowMarks: Record<string, boolean> = {
    bold: !!active.bold,
    italic: !!active.italic,
    underline: !!active.underline,
    inlineCode: !!active.code,
    link: !!active.link,
    alignment: selectedAlignments.some(Boolean),
  };

  return (
    <FloatingToolbarSurface
      ref={contextMenu && fixedToolbar ? undefined : setToolbarRef}
      fixed={fixed}
      style={
        contextMenu || fixed
          ? undefined
          : {
              top: toolbarPosition!.top + toolbarOffsetY,
              left: toolbarPosition!.left + toolbarOffset,
            }
      }
      className={
        contextMenu || fixed
          ? "pointer-events-auto"
          : "pointer-events-auto absolute z-[60] -translate-x-1/2 -translate-y-full"
      }
      onMouseDown={(event) => {
        if ((event.target as HTMLElement).closest("button")) {
          event.preventDefault();
        }
      }}
    >
      {visibleGroups.map((group) => (
        <ToolbarGroup
          key={group.key}
          ref={
            (groupRefCallbacks.current[group.key] ??= (element) => {
              toolbarGroupRefs.current[group.key] = element;
            })
          }
        >
          {group.items.map((item) => (
            <span
              key={item.key}
              data-rte-toolbar-item={item.key}
              ref={
                (itemRefCallbacks.current[item.key] ??= (element) => {
                  toolbarItemRefs.current[item.key] = element;
                })
              }
              style={{ display: "inline-flex", flexShrink: 0 }}
            >
              {item.content}
            </span>
          ))}
        </ToolbarGroup>
      ))}
      <MoreOptions
        context={context}
        hiddenGroups={hiddenGroups}
        overflowLabels={overflowLabels}
        overflowMarks={overflowMarks}
        contextMenu={contextMenu}
      />
    </FloatingToolbarSurface>
  );
}
