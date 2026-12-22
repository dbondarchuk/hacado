"use client";

import { ToolbarGroup } from "@hacado/ui/toolbar";
import { toolbarLayoutGroups } from "../../lib/toolbar-feature-layout";
import { FloatingToolbarSurface } from "../floating-toolbar-surface";

import type { EditableTextController } from "./use-editable-text-controller";

import { MoreOptions } from "./more-options";
import { createToolbarPluginContext } from "./toolbar-context";
import { toolbarFeatures } from "./toolbar-plugins";

export function EditableToolbar({
  editor,
  contextMenu = false,
}: {
  editor: EditableTextController;
  contextMenu?: boolean;
}) {
  const {
    toolbarPosition,
    t,
    active,
    selectedAlignments,
    caretToolbar,
    inline,
    variant,
    markdownTableCell,
    blockType,
    overflowItems,
    setToolbarRef,
    toolbarOffsetY,
    toolbarOffset,
    toolbarGroupRefs,
    toolbarItemRefs,
  } = editor;

  if (!toolbarPosition) return null;

  const context = createToolbarPluginContext(editor);
  const availableGroups = toolbarLayoutGroups({
    inline,
    caretToolbar,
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
      ref={setToolbarRef}
      style={
        contextMenu
          ? undefined
          : {
              top: toolbarPosition.top + toolbarOffsetY,
              left: toolbarPosition.left + toolbarOffset,
            }
      }
      className={
        contextMenu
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
          ref={(element) => {
            toolbarGroupRefs.current[group.key] = element;
          }}
        >
          {group.items.map((item) => (
            <span
              key={item.key}
              data-rte-toolbar-item={item.key}
              ref={(element) => {
                toolbarItemRefs.current[item.key] = element;
              }}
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
