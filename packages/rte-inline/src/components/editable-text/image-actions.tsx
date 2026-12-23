"use client";

import { Button } from "@hacado/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ImageIcon,
  Trash2,
} from "lucide-react";
import { createPortal } from "react-dom";
import { ImagePicker } from "./image-picker";
import type { EditableTextController } from "./use-editable-text-controller";

export function ImageActions({ editor }: { editor: EditableTextController }) {
  const {
    selectedImage,
    setSelectedImage,
    imagePosition,
    imageActionRef,
    portalElement,
    resizeImage,
    resizeImageBy,
    alignImage,
    emit,
    t,
    popupId,
    variant,
  } = editor;

  if (!selectedImage || !imagePosition) return null;

  const currentAlignment = selectedImage.dataset.rteImageAlign || "center";
  const AlignmentIcon =
    currentAlignment === "left"
      ? AlignLeft
      : currentAlignment === "right"
        ? AlignRight
        : AlignCenter;

  const controls = (
    <div
      ref={imageActionRef}
      data-rte-popup={popupId}
      className="pointer-events-auto absolute z-[60] flex -translate-x-1/2 rounded-lg border border-border bg-popover p-1 shadow-lg"
      style={{ top: imagePosition.toolbarTop, left: imagePosition.toolbarLeft }}
      onMouseDown={(event) => {
        if ((event.target as HTMLElement).closest("button")) {
          event.preventDefault();
        }
      }}
    >
      <ImagePicker editor={editor} target={selectedImage}>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={t("rte.body.image")}
        >
          <ImageIcon className="size-4" />
        </Button>
      </ImagePicker>
      {variant !== "markdown" && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={t("rte.body.alignment")}
            >
              <AlignmentIcon className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            container={portalElement}
            data-rte-popup={popupId}
            data-rte-image-alignment={popupId}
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
                onSelect={() => alignImage(alignment)}
              >
                <Icon className="mr-2 size-4" />
                {label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label={t("rte.body.removeImage")}
        onClick={() => {
          selectedImage.remove();
          setSelectedImage(null);
          emit();
        }}
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );

  return (
    <>
      {portalElement ? createPortal(controls, portalElement) : controls}
      {variant !== "markdown" && (
        <div
          data-rte-popup={popupId}
          data-rte-image-resize={popupId}
          style={{
            position: "absolute",
            top: imagePosition.top,
            left: imagePosition.left,
            width: imagePosition.width,
            height: imagePosition.height,
            pointerEvents: "none",
            zIndex: 2,
          }}
        >
          {(["left", "right"] as const).map((side) => (
            <button
              key={side}
              type="button"
              aria-label={t("rte.body.resizeImage")}
              onPointerDown={(event) => resizeImage(event, side)}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  resizeImageBy(
                    (event.key === "ArrowRight" ? 1 : -1) *
                      (side === "right" ? 1 : -1) *
                      (event.shiftKey ? 10 : 1),
                  );
                }
              }}
              style={{
                position: "absolute",
                [side]: "-4px",
                top: "50%",
                transform: "translateY(-50%)",
                width: "8px",
                height: "36px",
                border: 0,
                borderRadius: "4px",
                background: "hsl(var(--primary))",
                cursor: "ew-resize",
                pointerEvents: "auto",
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
