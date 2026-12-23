"use client";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { ToolbarButton } from "@hacado/ui/toolbar";
import {
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
} from "lucide-react";

import type {
  ToolbarGroupSpec,
  ToolbarPluginContext,
} from "../toolbar-context";

export function createBlockToolbarGroup(
  context: ToolbarPluginContext,
): ToolbarGroupSpec {
  const {
    t,
    command,
    inline,
    blockMenuOpen,
    setBlockMenuOpen,
    blockType,
    popupId,
    selectedTypes,
    listStyleOpen,
    setListStyleOpen,
    listStyle,
    selectedListRef,
    ref,
    setListStyle,
    emit,
    selectionRef,
    saveSelection,
    menuViewportStyle,
    portalElement,
  } = context;

  const runBlockCommand = (name: string, argument?: string) => {
    command(name, argument);
    const root = ref.current;
    const range = selectionRef.current?.cloneRange();
    const document = root?.ownerDocument;
    const view = document?.defaultView;
    if (!root || !range || !document || !view) return;

    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };

    document.addEventListener("pointerdown", cancel, {
      capture: true,
      once: true,
    });

    view.requestAnimationFrame(() => {
      document.removeEventListener("pointerdown", cancel, true);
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

  return {
    key: "block",
    items: [
      {
        key: "paragraph",
        content: !inline && (
          <DropdownMenu
            modal={false}
            open={blockMenuOpen}
            onOpenChange={setBlockMenuOpen}
          >
            <DropdownMenuTrigger asChild>
              <ToolbarButton
                size="sm"
                aria-label={t("rte.body.paragraph")}
                tooltip={t("rte.body.paragraph")}
              >
                {blockType === "p" ? (
                  <Pilcrow className="size-4" />
                ) : blockType === "blockquote" ? (
                  <Quote className="size-4" />
                ) : blockType === "pre" ? (
                  <Code2 className="size-4" />
                ) : blockType === "ul" ? (
                  <List className="size-4" />
                ) : blockType === "ol" ? (
                  <ListOrdered className="size-4" />
                ) : (
                  <span className="text-xs font-semibold">
                    {blockType.toUpperCase()}
                  </span>
                )}
              </ToolbarButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              container={portalElement}
              style={{ ...menuViewportStyle, zIndex: 70 }}
              data-rte-popup={popupId}
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              {(
                [
                  "p",
                  "h1",
                  "h2",
                  "h3",
                  "h4",
                  "h5",
                  "h6",
                  "blockquote",
                  "pre",
                ] as const
              ).map((type) => (
                <DropdownMenuCheckboxItem
                  key={type}
                  checked={
                    selectedTypes.length
                      ? selectedTypes.includes(type)
                      : blockType === type
                  }
                  onSelect={(event) => {
                    event.preventDefault();
                    setBlockMenuOpen(false);
                    runBlockCommand("formatBlock", type);
                  }}
                >
                  {type === "p" ? (
                    <Pilcrow />
                  ) : type === "h1" ? (
                    <Heading1 />
                  ) : type === "h2" ? (
                    <Heading2 />
                  ) : type === "h3" ? (
                    <Heading3 />
                  ) : type === "h4" ? (
                    <Heading4 />
                  ) : type === "h5" ? (
                    <Heading5 />
                  ) : type === "h6" ? (
                    <Heading6 />
                  ) : type === "blockquote" ? (
                    <Quote />
                  ) : (
                    <Code2 />
                  )}
                  {type === "p"
                    ? t("rte.body.paragraph")
                    : type === "blockquote"
                      ? t("rte.body.quote")
                      : type === "pre"
                        ? t("rte.body.codeBlock")
                        : t(
                            `rte.body.heading${type.slice(1)}` as "rte.body.heading1",
                          )}
                </DropdownMenuCheckboxItem>
              ))}
              {(["ul", "ol"] as const).map((type) => (
                <DropdownMenuCheckboxItem
                  key={type}
                  checked={selectedTypes.includes(type)}
                  onSelect={(event) => {
                    event.preventDefault();
                    setBlockMenuOpen(false);
                    runBlockCommand(
                      type === "ul"
                        ? "insertUnorderedList"
                        : "insertOrderedList",
                    );
                  }}
                >
                  {type === "ul" ? <List /> : <ListOrdered />}
                  {type === "ul"
                    ? t("rte.body.bullets")
                    : t("rte.body.numbers")}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
      {
        key: "listStyle",
        content: !inline && (blockType === "ul" || blockType === "ol") && (
          <DropdownMenu
            modal={false}
            open={listStyleOpen}
            onOpenChange={setListStyleOpen}
          >
            <DropdownMenuTrigger asChild>
              <ToolbarButton
                size="sm"
                aria-label={t("rte.body.listStyle")}
                tooltip={t("rte.body.listStyle")}
              >
                <span className="text-xs">
                  {(
                    {
                      disc: "•",
                      circle: "○",
                      square: "▪",
                      decimal: "1.",
                      "lower-alpha": "a.",
                      "upper-alpha": "A.",
                      "lower-roman": "i.",
                      "upper-roman": "I.",
                    } as Record<string, string>
                  )[listStyle] ?? "•"}
                </span>
              </ToolbarButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              container={portalElement}
              style={{ ...menuViewportStyle, zIndex: 70 }}
              data-rte-popup={popupId}
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              {(blockType === "ul"
                ? ["disc", "circle", "square"]
                : [
                    "decimal",
                    "lower-alpha",
                    "upper-alpha",
                    "lower-roman",
                    "upper-roman",
                  ]
              ).map((style) => (
                <DropdownMenuCheckboxItem
                  key={style}
                  checked={listStyle === style}
                  onSelect={() => {
                    const list = selectedListRef.current;
                    if (!list || !ref.current?.contains(list)) return;

                    list.style.listStyleType = style;
                    setListStyle(style);
                    emit();
                    const selection = list.ownerDocument.getSelection();
                    if (selectionRef.current) {
                      selection?.removeAllRanges();
                      selection?.addRange(selectionRef.current);
                    }

                    ref.current?.focus();
                    saveSelection();
                  }}
                >
                  <span className="w-6 text-center">
                    {
                      (
                        {
                          disc: "•",
                          circle: "○",
                          square: "▪",
                          decimal: "1.",
                          "lower-alpha": "a.",
                          "upper-alpha": "A.",
                          "lower-roman": "i.",
                          "upper-roman": "I.",
                        } as Record<string, string>
                      )[style]
                    }
                  </span>
                  {t(
                    `rte.body.listStyles.${({ disc: "disc", circle: "circle", square: "square", decimal: "decimal", "lower-alpha": "lowerAlpha", "upper-alpha": "upperAlpha", "lower-roman": "lowerRoman", "upper-roman": "upperRoman" } as Record<string, "disc" | "circle" | "square" | "decimal" | "lowerAlpha" | "upperAlpha" | "lowerRoman" | "upperRoman">)[style]}`,
                  )}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
  };
}
