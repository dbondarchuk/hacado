"use client";

import { ImagePreview } from "@hacado/ui-admin/image-preview";
import { Button } from "@hacado/ui/button";
import { FileText, X } from "lucide-react";
import { useEffect, useState } from "react";

const previewableImages = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export function LocalFilePreview({
  file,
  onRemove,
}: {
  file: File;
  onRemove: () => void;
}) {
  const [preview, setPreview] = useState<{ file: File; url: string }>();
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    if (!previewableImages.has(file.type)) return;

    const objectUrl = URL.createObjectURL(file);
    setPreview({ file, url: objectUrl });
    setImageFailed(false);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-lg border bg-background p-3">
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
        {preview?.file === file && !imageFailed ? (
          <ImagePreview
            src={preview.url}
            alt={`Preview of ${file.name}`}
            className="size-full object-contain"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <FileText className="size-6 text-muted-foreground" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={file.name}>
          {file.name}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {file.size < 1024 * 1024
            ? `${Math.max(1, Math.ceil(file.size / 1024))} KB`
            : `${(file.size / (1024 * 1024)).toFixed(1)} MB`}{" "}
          - Ready to upload
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove ${file.name}`}
        onClick={onRemove}
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
