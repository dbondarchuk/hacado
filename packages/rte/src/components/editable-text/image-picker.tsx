"use client";

import { AssetSelectorInput } from "@hacado/ui-admin/asset-selector-input";
import { Button } from "@hacado/ui/button";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import React from "react";
import { safeImageUrl } from "../../lib/body-text";
import type { EditableTextController } from "./use-editable-text-controller";

export function ImagePicker({
  editor,
  target,
  children,
}: {
  editor: EditableTextController;
  target?: HTMLElement | null;
  children: React.ReactElement;
}) {
  const {
    t,
    portalElement,
    popupId,
    usesAbsoluteUrl,
    variant,
    imageOpen,
    setImageOpen,
    imageAssetOpen,
    setImageAssetOpen,
    imagePopoverRef,
    insertImage,
    updateImage,
    uploadImages,
  } = editor;

  const [url, setUrl] = React.useState("");
  const [caption, setCaption] = React.useState("");
  const [alt, setAlt] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);
  const urlId = React.useId();
  const captionId = React.useId();
  const altId = React.useId();
  const apply = (src: string) => {
    if (!safeImageUrl(src)) return;

    if (target) updateImage(src, caption, alt);
    else insertImage(src, alt, variant === "markdown" ? undefined : caption);

    setImageOpen(false);
  };

  return (
    <Popover
      open={imageOpen}
      onOpenChange={(open) => {
        if (open) {
          const image = target?.querySelector("img");
          setUrl(image?.getAttribute("src") ?? "");
          setCaption(target?.querySelector("figcaption")?.textContent ?? "");
          setAlt(image?.getAttribute("alt") ?? "");
        }

        if (!open && imageAssetOpen) return;

        setImageOpen(open);
      }}
    >
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        ref={imagePopoverRef}
        container={portalElement}
        data-rte-popup={popupId}
        className="w-72 space-y-3 p-3"
        style={{
          maxWidth: "calc(100vw - 16px)",
          zIndex: 70,
          // Radix caches the popper wrapper's z-index when it mounts, so hide
          // the picker while keeping it mounted for the asset dialog.
          visibility: imageAssetOpen ? "hidden" : undefined,
        }}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          const target = event.target as HTMLInputElement;
          if (
            event.key !== "Enter" ||
            imageAssetOpen ||
            event.nativeEvent.isComposing ||
            target.tagName !== "INPUT" ||
            target.type === "file"
          ) {
            return;
          }

          event.preventDefault();
          event.stopPropagation();
          apply(url.trim());
        }}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (imageAssetOpen || target?.contains(event.target as Node)) {
            event.preventDefault();
          }
        }}
      >
        <div className="space-y-1">
          <Label htmlFor={urlId}>{t("rte.body.imageUrl")}</Label>
          <AssetSelectorInput
            id={urlId}
            h="xs"
            value={url}
            accept="image/*"
            fullUrl={usesAbsoluteUrl}
            portalContainer={portalElement?.ownerDocument.body}
            onOpenChange={setImageAssetOpen}
            onChange={(value) => {
              setUrl(value);
              if (!target) {
                setCaption("");
                setAlt("");
              }
            }}
            onAssetSelected={(asset) => {
              const name = asset.credits?.name?.trim();
              const source = asset.credits?.sourceName?.trim();
              setCaption(
                name && source
                  ? t("rte.body.imageAttribution", { name, source })
                  : "",
              );

              setAlt(asset.description ?? "");
            }}
          />
        </div>
        {target && (
          <>
            {variant !== "markdown" && (
              <div className="space-y-1">
                <Label htmlFor={captionId}>{t("rte.body.imageCaption")}</Label>
                <Input
                  id={captionId}
                  h="xs"
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                />
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor={altId}>{t("rte.body.imageAlt")}</Label>
              <Input
                id={altId}
                h="xs"
                value={alt}
                onChange={(event) => setAlt(event.target.value)}
              />
            </div>
          </>
        )}
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => fileRef.current?.click()}
          >
            {t("rte.body.uploadImage")}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple={!target}
            style={{ display: "none" }}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              if (!files.length) return;

              uploadImages(files, target);
              setImageOpen(false);
            }}
          />
          <Button
            type="button"
            size="xs"
            disabled={!safeImageUrl(url)}
            onClick={() => apply(url.trim())}
          >
            {t("rte.common.apply")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
