"use client";

import { PageSelectorDialog } from "@hacado/ui-admin/page-selector-dialog";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import { ToolbarButton } from "@hacado/ui/toolbar";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Globe,
  ImageIcon,
  Italic,
  Link2,
  Underline,
} from "lucide-react";

import { safeLinkUrl } from "../../../lib/body-text";
import { ImagePicker } from "../image-picker";
import { TableMenu } from "../table-menu";
import type {
  ToolbarGroupSpec,
  ToolbarPluginContext,
} from "../toolbar-context";

export function createMarksToolbarGroup(
  context: ToolbarPluginContext,
): ToolbarGroupSpec {
  const {
    t,
    command,
    inline,
    variant,
    popupId,
    active,
    toggleInlineCode,
    caretToolbar,
    blockType,
    linkOpen,
    prepareLink,
    setLinkOpen,
    linkTextId,
    linkText,
    setLinkText,
    linkUrlId,
    linkUrl,
    setLinkUrl,
    linkNewTabId,
    linkNewTab,
    setLinkNewTab,
    activeLinkRef,
    removeLink,
    linkAcrossBlocks,
    applyLink,
    alignMenuOpen,
    setAlignMenuOpen,
    selectedAlignments,
    alignment,
    toggleAlignment,
    menuViewportStyle,
    portalElement,
    usesAbsoluteUrl,
    pageSelectorOpen,
    setPageSelectorOpen,
  } = context;

  const canApplyLink = !!linkText && !linkAcrossBlocks && safeLinkUrl(linkUrl);

  return {
    key: "marks",
    items: [
      {
        key: "bold",
        content: (
          <ToolbarButton
            size="sm"
            aria-label={t("rte.plugins.bold.label")}
            aria-pressed={!!active.bold}
            className="aria-pressed:bg-accent aria-pressed:text-accent-foreground aria-pressed:hover:bg-accent"
            tooltip={t("rte.plugins.bold.toolbar")}
            onClick={() => command("bold")}
          >
            <Bold className="size-4" />
          </ToolbarButton>
        ),
      },
      {
        key: "italic",
        content: (
          <ToolbarButton
            size="sm"
            aria-label={t("rte.plugins.italic.label")}
            aria-pressed={!!active.italic}
            className="aria-pressed:bg-accent aria-pressed:text-accent-foreground aria-pressed:hover:bg-accent"
            tooltip={t("rte.plugins.italic.toolbar")}
            onClick={() => command("italic")}
          >
            <Italic className="size-4" />
          </ToolbarButton>
        ),
      },
      {
        key: "underline",
        content: (
          <ToolbarButton
            size="sm"
            aria-label={t("rte.plugins.underline.label")}
            aria-pressed={!!active.underline}
            className="aria-pressed:bg-accent aria-pressed:text-accent-foreground aria-pressed:hover:bg-accent"
            tooltip={t("rte.plugins.underline.toolbar")}
            onClick={() => command("underline")}
          >
            <Underline className="size-4" />
          </ToolbarButton>
        ),
      },
      {
        key: "inlineCode",
        content: (
          <ToolbarButton
            size="sm"
            aria-label={t("rte.body.inlineCode")}
            disabled={caretToolbar && blockType === "pre"}
            aria-pressed={!!active.code}
            className="aria-pressed:bg-accent aria-pressed:text-accent-foreground aria-pressed:hover:bg-accent"
            tooltip={t("rte.body.inlineCodeTooltip")}
            onClick={toggleInlineCode}
          >
            <Code className="size-4" />
          </ToolbarButton>
        ),
      },
      {
        key: "link",
        content: !inline && (
          <Popover
            open={linkOpen}
            onOpenChange={(open) => {
              if (open) prepareLink();
              setLinkOpen(open);
            }}
          >
            <PopoverTrigger asChild>
              <ToolbarButton
                size="sm"
                aria-label={t("rte.body.link")}
                aria-pressed={!!active.link}
                className={active.link ? "bg-accent" : undefined}
                tooltip={t("rte.body.link")}
              >
                <Link2 className="size-4" />
              </ToolbarButton>
            </PopoverTrigger>
            <PopoverContent
              container={portalElement}
              data-rte-popup={popupId}
              className="w-72 space-y-3 p-3"
              style={{ maxWidth: "calc(100vw - 16px)", zIndex: 70 }}
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                const target = event.target as HTMLElement;
                if (
                  event.key !== "Enter" ||
                  event.nativeEvent.isComposing ||
                  target.tagName !== "INPUT"
                ) {
                  return;
                }

                event.preventDefault();
                event.stopPropagation();
                if (canApplyLink) applyLink();
              }}
              onOpenAutoFocus={(event) => event.preventDefault()}
              onInteractOutside={(event) => {
                if (pageSelectorOpen) event.preventDefault();
              }}
            >
              <div className="space-y-1">
                <Label htmlFor={linkTextId}>{t("rte.body.linkText")}</Label>
                <Input
                  id={linkTextId}
                  h="xs"
                  value={linkText}
                  onChange={(event) => setLinkText(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={linkUrlId}>{t("rte.body.linkUrl")}</Label>
                <div className="flex gap-1">
                  <Input
                    id={linkUrlId}
                    h="xs"
                    value={linkUrl}
                    onChange={(event) => setLinkUrl(event.target.value)}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    aria-label={t("rte.body.selectPage")}
                    onClick={() => setPageSelectorOpen(true)}
                  >
                    <Globe className="size-4" />
                  </Button>
                </div>
              </div>
              {variant !== "markdown" && (
                <div className="flex items-center gap-2">
                  <Checkbox
                    id={linkNewTabId}
                    checked={linkNewTab}
                    onCheckedChange={(checked) =>
                      setLinkNewTab(checked === true)
                    }
                  />
                  <Label htmlFor={linkNewTabId}>
                    {t("rte.body.openNewTab")}
                  </Label>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={!activeLinkRef.current}
                  onClick={removeLink}
                >
                  {t("rte.body.unlink")}
                </Button>
                <Button
                  type="button"
                  size="xs"
                  disabled={!canApplyLink}
                  onClick={applyLink}
                >
                  {t("rte.common.apply")}
                </Button>
              </div>
            </PopoverContent>
            {pageSelectorOpen && (
              <span onClick={(event) => event.stopPropagation()}>
                <PageSelectorDialog
                  portalContainer={portalElement?.ownerDocument.body}
                  isOpen={pageSelectorOpen}
                  close={() => setPageSelectorOpen(false)}
                  onSelected={(page) => {
                    setLinkUrl(usesAbsoluteUrl ? page.url : `/${page.slug}`);
                    setPageSelectorOpen(false);
                  }}
                />
              </span>
            )}
          </Popover>
        ),
      },
      {
        key: "image",
        content: !inline && (
          <ImagePicker editor={context}>
            <ToolbarButton
              size="sm"
              aria-label={t("rte.body.image")}
              tooltip={t("rte.body.image")}
            >
              <ImageIcon className="size-4" />
            </ToolbarButton>
          </ImagePicker>
        ),
      },
      { key: "table", content: !inline && <TableMenu editor={context} /> },
      {
        key: "alignment",
        content: !inline && (
          <DropdownMenu
            modal={false}
            open={alignMenuOpen}
            onOpenChange={setAlignMenuOpen}
          >
            <DropdownMenuTrigger asChild>
              <ToolbarButton
                size="sm"
                aria-label={t("rte.body.alignment")}
                aria-pressed={selectedAlignments.some(Boolean)}
                className={
                  selectedAlignments.some(Boolean) ? "bg-accent" : undefined
                }
                tooltip={t("rte.body.alignment")}
              >
                {alignment === "center" ? (
                  <AlignCenter className="size-4" />
                ) : alignment === "right" ? (
                  <AlignRight className="size-4" />
                ) : (
                  <AlignLeft className="size-4" />
                )}
              </ToolbarButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              container={portalElement}
              style={{ ...menuViewportStyle, zIndex: 70 }}
              data-rte-popup={popupId}
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              {(["left", "center", "right"] as const).map((value) => (
                <DropdownMenuCheckboxItem
                  key={value}
                  checked={selectedAlignments.includes(value)}
                  onSelect={() => toggleAlignment(value)}
                >
                  {value === "left"
                    ? t("rte.body.alignLeft")
                    : value === "center"
                      ? t("rte.body.alignCenter")
                      : t("rte.body.alignRight")}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
  };
}
