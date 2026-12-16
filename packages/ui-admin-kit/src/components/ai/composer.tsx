"use client";

import { useI18n } from "@hacado/i18n/client";
import { ImagePreview } from "@hacado/ui-admin/image-preview";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Textarea } from "@hacado/ui/textarea";
import {
  TextareaGroup,
  TextareaGroupFooter,
  textareaGroupControlClassName,
} from "@hacado/ui/textarea-group";
import { ArrowUp, ImagePlus, Plus, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function AiComposer(props: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop?: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** Host-specific placeholder (product name / context). */
  placeholder: string;
  leading?: ReactNode;
  autoFocusWhenIdle?: boolean;
  className?: string;
  images?: File[];
  onImagesChange?: (images: File[]) => void;
  imageLabels?: { add: string; remove: string; invalid: string };
}) {
  const t = useI18n("admin");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [draggingFiles, setDraggingFiles] = useState(false);
  useEffect(() => {
    const resetDrag = () => {
      dragDepth.current = 0;
      setDraggingFiles(false);
    };

    window.addEventListener("dragend", resetDrag);
    window.addEventListener("drop", resetDrag);
    window.addEventListener("blur", resetDrag);
    return () => {
      window.removeEventListener("dragend", resetDrag);
      window.removeEventListener("drop", resetDrag);
      window.removeEventListener("blur", resetDrag);
    };
  }, []);

  const [imageError, setImageError] = useState("");
  const [previews, setPreviews] = useState<string[]>([]);
  useEffect(() => {
    const urls = (props.images ?? []).map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [props.images]);

  const addFiles = (files: File[]) => {
    if (!props.onImagesChange || props.loading) return;

    const next = [...(props.images ?? []), ...files];
    if (
      next.length > 3 ||
      files.some(
        (file) =>
          !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
          file.size === 0 ||
          file.size > 10 * 1024 * 1024,
      )
    ) {
      setImageError(props.imageLabels?.invalid ?? "");
      return;
    }

    setImageError("");
    props.onImagesChange(next);
  };

  const canSend =
    (Boolean(props.value.trim()) || Boolean(props.images?.length)) &&
    !props.loading &&
    !props.disabled;

  useEffect(() => {
    if (props.autoFocusWhenIdle === false) return;

    if (!props.loading) {
      textareaRef.current?.focus();
    }
  }, [props.loading, props.autoFocusWhenIdle]);

  return (
    <div
      onDragEnter={(event) => {
        if (
          !props.onImagesChange ||
          props.loading ||
          props.disabled ||
          !event.dataTransfer.types.includes("Files")
        ) {
          return;
        }

        event.preventDefault();
        dragDepth.current += 1;
        setDraggingFiles(true);
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDraggingFiles(false);
      }}
      onDragOver={(event) => {
        if (
          props.onImagesChange &&
          event.dataTransfer.types.includes("Files")
        ) {
          event.preventDefault();
          event.dataTransfer.dropEffect =
            props.loading || props.disabled ? "none" : "copy";
        }
      }}
      onDrop={(event) => {
        if (!props.onImagesChange) return;

        event.preventDefault();
        dragDepth.current = 0;
        setDraggingFiles(false);
        if (props.loading || props.disabled) return;

        addFiles(Array.from(event.dataTransfer.files));
      }}
      className={cn(
        "border-border relative shrink-0 border-t px-1 pt-3 pb-1",
        props.className,
      )}
    >
      {draggingFiles && !props.loading && !props.disabled ? (
        <div
          className="pointer-events-none absolute inset-1 z-20 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary bg-background/95 text-primary"
          role="status"
        >
          <ImagePlus className="size-6" />
          <span className="text-sm font-medium">
            {t("avo.images.dropHere")}
          </span>
          <span className="px-3 text-center text-xs text-muted-foreground">
            {t("avo.images.invalid")}
          </span>
        </div>
      ) : null}
      <TextareaGroup>
        {previews.length ? (
          <div className="flex gap-2 p-2">
            {previews.map((url, index) => (
              <div key={url} className="relative h-24 w-24">
                <ImagePreview
                  src={url}
                  alt={(props.images ?? [])[index]?.name ?? ""}
                  className="h-full w-full rounded object-cover"
                />
                <button
                  type="button"
                  className="absolute right-0 top-0 rounded bg-background p-1"
                  aria-label={props.imageLabels?.remove}
                  disabled={props.loading}
                  onClick={() =>
                    props.onImagesChange?.(
                      (props.images ?? []).filter((_, i) => i !== index),
                    )
                  }
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        {imageError ? (
          <p role="alert" className="text-destructive px-2 text-xs">
            {imageError}
          </p>
        ) : null}
        <Textarea
          onPaste={(event) => {
            const files = Array.from(event.clipboardData.files);
            if (files.length && props.onImagesChange) {
              event.preventDefault();
              addFiles(files);
              const text = event.clipboardData.getData("text/plain");
              if (text) {
                const input = event.currentTarget;
                props.onChange(
                  props.value.slice(0, input.selectionStart) +
                    text +
                    props.value.slice(input.selectionEnd),
                );
              }
            }
          }}
          ref={textareaRef}
          value={props.value}
          onChange={(event) => props.onChange(event.target.value)}
          placeholder={props.placeholder}
          rows={3}
          disabled={props.disabled && !props.loading}
          className={cn(
            textareaGroupControlClassName,
            "min-h-[72px] resize-none text-base md:text-[13px]",
          )}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();

              if (props.loading) return;
              if (!canSend) return;

              props.onSubmit();
            }
          }}
        />
        <TextareaGroupFooter>
          {props.onImagesChange ? (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                hidden
                onChange={(event) => {
                  addFiles(Array.from(event.target.files ?? []));
                  event.target.value = "";
                }}
              />
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8 shrink-0"
                disabled={props.loading}
                aria-label={props.imageLabels?.add}
                onClick={() => fileRef.current?.click()}
              >
                <Plus className="size-4" />
              </Button>
            </>
          ) : null}
          <div className="min-w-0 flex-1 pb-0.5">{props.leading}</div>
          <Button
            type="button"
            size="icon"
            variant={props.loading ? "secondary" : "default"}
            className="size-8 shrink-0"
            disabled={props.loading ? !props.onStop : !canSend}
            onClick={() => {
              if (props.loading) {
                props.onStop?.();
                return;
              }

              props.onSubmit();
            }}
          >
            {props.loading ? (
              <Square className="size-3.5 fill-current" />
            ) : (
              <ArrowUp className="size-4" />
            )}
            <span className="sr-only">
              {props.loading ? t("ai.stop") : t("ai.send")}
            </span>
          </Button>
        </TextareaGroupFooter>
      </TextareaGroup>
    </div>
  );
}
