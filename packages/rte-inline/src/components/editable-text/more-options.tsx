"use client";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { ToolbarButton, ToolbarGroup } from "@hacado/ui/toolbar";
import {
  Eraser,
  Indent,
  Minus,
  MoreHorizontal,
  Outdent,
  Strikethrough,
  Subscript,
  Superscript,
} from "lucide-react";
import React from "react";

import type { ToolbarGroupSpec, ToolbarPluginContext } from "./toolbar-context";

export function MoreOptions({
  context,
  hiddenGroups,
  overflowLabels,
  overflowMarks,
  contextMenu,
}: {
  context: ToolbarPluginContext;
  hiddenGroups: ToolbarGroupSpec[];
  overflowLabels: Record<string, string>;
  overflowMarks: Record<string, boolean>;
  contextMenu: boolean;
}) {
  const {
    selectedStyles,
    t,
    command,
    inline,
    variant,
    markdownTableCell,
    blockType,
    popupId,
    inlineStyle,
    fontLibraryRef,
    active,
    moreGroupRef,
    moreOpen,
    setMoreOpen,
    menuViewportStyle,
    portalElement,
    imageAssetOpen,
    pageSelectorOpen,
    ref,
    selectionRef,
    saveSelection,
    fixedToolbar,
  } = context;

  const applyStyle = (
    property: "letterSpacing" | "textTransform" | "lineHeight",
    value: string,
  ) => {
    inlineStyle(property, value);
    if (!contextMenu && !fixedToolbar) return;

    const root = ref.current;
    const range = selectionRef.current?.cloneRange();
    const document = root?.ownerDocument;
    const view = document?.defaultView;
    if (!root || !range || !document || !view) return;

    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };

    const documents = new Set(
      [document, portalElement?.ownerDocument].filter(
        (doc): doc is Document => !!doc,
      ),
    );

    documents.forEach((doc) =>
      doc.addEventListener("pointerdown", cancel, {
        capture: true,
        once: true,
      }),
    );

    view.requestAnimationFrame(() => {
      documents.forEach((doc) =>
        doc.removeEventListener("pointerdown", cancel, true),
      );

      const active = document.activeElement;
      if (
        cancelled ||
        !root.isConnected ||
        !root.contains(range.commonAncestorContainer) ||
        (active &&
          active !== document.body &&
          !root.contains(active) &&
          !active.closest(`[data-rte-popup="${popupId}"]`))
      ) {
        return;
      }

      root.focus({ preventScroll: true });
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      selectionRef.current = range.cloneRange();
      saveSelection();
    });
  };

  return (
    <ToolbarGroup ref={moreGroupRef}>
      <DropdownMenu open={moreOpen} onOpenChange={setMoreOpen} modal={false}>
        <DropdownMenuTrigger asChild>
          <ToolbarButton
            size="sm"
            aria-label={t("rte.toolbar.moreOptions")}
            tooltip={t("rte.toolbar.moreOptions")}
          >
            <MoreHorizontal className="size-4" />
          </ToolbarButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          container={portalElement}
          data-rte-popup={popupId}
          className="max-h-[70vh] overflow-y-auto"
          style={{
            zIndex: 70,
            maxWidth: "calc(100vw - 16px)",
            minWidth: "min(15rem, calc(100vw - 16px))",
          }}
          onKeyDown={(event) => event.stopPropagation()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (imageAssetOpen || pageSelectorOpen) {
              event.preventDefault();
              return;
            }

            const target = event.target as Element;
            if (target.closest?.(`[data-rte-popup="${popupId}"]`)) {
              event.preventDefault();
            }

            const combobox =
              fontLibraryRef.current?.querySelector<HTMLButtonElement>(
                '[role="combobox"][aria-expanded="true"]',
              );

            if (
              combobox?.ownerDocument
                .getElementById(combobox.getAttribute("aria-controls") ?? "")
                ?.contains(target)
            ) {
              event.preventDefault();
            }
          }}
        >
          {hiddenGroups.length > 0 && (
            <div className="border-b pb-1 mb-1">
              {hiddenGroups.flatMap((group) =>
                group.items.map((item) => {
                  const activate = (container: HTMLElement) => {
                    const button =
                      container.querySelector<HTMLButtonElement>("button");

                    if (!button || button.disabled) return;

                    if (button.getAttribute("aria-haspopup") === "menu") {
                      const view = button.ownerDocument.defaultView;
                      if (view) {
                        button.dispatchEvent(
                          new view.KeyboardEvent("keydown", {
                            key: "ArrowDown",
                            bubbles: true,
                            cancelable: true,
                          }),
                        );
                      }
                    } else button.click();
                  };

                  const menuProps = {
                    "aria-label": overflowLabels[item.key],
                    onClick: (event: React.MouseEvent<HTMLDivElement>) => {
                      const button = (event.target as Element).closest(
                        "button",
                      );

                      if (!button) activate(event.currentTarget);
                      else if (!button.hasAttribute("aria-haspopup")) {
                        setMoreOpen(false);
                      }
                    },
                    onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
                      if (
                        event.target === event.currentTarget &&
                        (event.key === "Enter" || event.key === " ")
                      ) {
                        event.preventDefault();
                        event.stopPropagation();
                        activate(event.currentTarget);
                      }
                    },
                    onSelect: (event: Event) => event.preventDefault(),
                  };

                  const content = (
                    <>
                      <span style={{ display: "inline-flex" }}>
                        {item.content}
                      </span>
                      <span className="min-w-0 truncate">
                        {overflowLabels[item.key]}
                      </span>
                    </>
                  );

                  return item.key in overflowMarks ? (
                    <DropdownMenuCheckboxItem
                      key={item.key}
                      checked={overflowMarks[item.key]}
                      {...menuProps}
                    >
                      {content}
                    </DropdownMenuCheckboxItem>
                  ) : (
                    <DropdownMenuItem key={item.key} {...menuProps}>
                      {content}
                    </DropdownMenuItem>
                  );
                }),
              )}
            </div>
          )}
          <DropdownMenuCheckboxItem
            checked={!!active.strikeThrough}
            onSelect={() => command("strikeThrough")}
          >
            <Strikethrough className="mr-2 size-4" />
            {t("rte.plugins.strikethrough.label")}
          </DropdownMenuCheckboxItem>
          {variant !== "markdown" && (
            <>
              <DropdownMenuCheckboxItem
                checked={!!active.superscript}
                onSelect={() => command("superscript")}
              >
                <Superscript className="mr-2 size-4" />
                {t("rte.plugins.superscript.label")}
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={!!active.subscript}
                onSelect={() => command("subscript")}
              >
                <Subscript className="mr-2 size-4" />
                {t("rte.plugins.subscript.label")}
              </DropdownMenuCheckboxItem>
            </>
          )}
          <DropdownMenuItem onSelect={() => command("removeFormat")}>
            <Eraser className="mr-2 size-4" />
            {t("rte.toolbar.clearFormat")}
          </DropdownMenuItem>
          {variant !== "markdown" && (
            <>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {t("rte.plugins.letterSpacing.toolbar")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  style={menuViewportStyle}
                  data-rte-popup={popupId}
                >
                  {(["inherit", "tight", "normal", "wide"] as const).map(
                    (name) => (
                      <DropdownMenuCheckboxItem
                        key={name}
                        checked={
                          selectedStyles.letterSpacing?.includes(
                            {
                              inherit: "inherit",
                              tight: "-0.025em",
                              normal: "normal",
                              wide: "0.05em",
                            }[name],
                          ) ?? false
                        }
                        onSelect={() =>
                          applyStyle(
                            "letterSpacing",
                            {
                              inherit: "inherit",
                              tight: "-0.025em",
                              normal: "normal",
                              wide: "0.05em",
                            }[name],
                          )
                        }
                      >
                        {t(`rte.plugins.letterSpacing.options.${name}`)}
                      </DropdownMenuCheckboxItem>
                    ),
                  )}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {t("rte.plugins.textTransform.toolbar")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  style={menuViewportStyle}
                  data-rte-popup={popupId}
                >
                  {(
                    [
                      "inherit",
                      "none",
                      "uppercase",
                      "lowercase",
                      "capitalize",
                    ] as const
                  ).map((name) => (
                    <DropdownMenuCheckboxItem
                      key={name}
                      checked={
                        selectedStyles.textTransform?.includes(name) ?? false
                      }
                      onSelect={() => applyStyle("textTransform", name)}
                    >
                      {t(`rte.plugins.textTransform.options.${name}`)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {t("rte.plugins.lineHeight.toolbar")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  style={menuViewportStyle}
                  data-rte-popup={popupId}
                >
                  {(
                    [
                      "inherit",
                      "tight",
                      "snug",
                      "normal",
                      "relaxed",
                      "loose",
                    ] as const
                  ).map((name, index) => (
                    <DropdownMenuCheckboxItem
                      key={name}
                      checked={
                        selectedStyles.lineHeight?.includes(
                          ["inherit", "1", "1.25", "1.5", "1.75", "2"][index],
                        ) ?? false
                      }
                      onSelect={() =>
                        applyStyle(
                          "lineHeight",
                          ["inherit", "1", "1.25", "1.5", "1.75", "2"][index],
                        )
                      }
                    >
                      {t(`rte.plugins.lineHeight.options.${name}`)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </>
          )}
          {!inline && (
            <>
              {contextMenu && !markdownTableCell && (
                <DropdownMenuItem
                  onSelect={() => command("insertHorizontalRule")}
                >
                  <Minus className="mr-2 size-4" />
                  {t("rte.body.rule")}
                </DropdownMenuItem>
              )}
              {!markdownTableCell &&
                (variant !== "markdown" ||
                  ["ul", "ol"].includes(blockType)) && (
                  <>
                    <DropdownMenuItem onSelect={() => command("indent")}>
                      <Indent className="mr-2 size-4" />
                      {t("rte.body.indent")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => command("outdent")}>
                      <Outdent className="mr-2 size-4" />
                      {t("rte.body.outdent")}
                    </DropdownMenuItem>
                  </>
                )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </ToolbarGroup>
  );
}
