"use client";

import type { ProspectAsset } from "@/lib/prospects/assets";
import { Button } from "@hacado/ui/button";
import { FileText, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

export function UploadedFilePreview({
  asset,
  href,
  onDelete,
  disabled,
}: {
  asset: ProspectAsset;
  href: string;
  onDelete: () => void;
  disabled?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-lg border bg-background p-3">
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md transition-colors hover:bg-muted/50"
      >
        <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
          {asset.contentType.startsWith("image/") && !failed ? (
            <Image
              src={href}
              alt=""
              width={64}
              height={64}
              unoptimized
              className="size-full object-contain"
              onError={() => setFailed(true)}
            />
          ) : (
            <FileText className="size-6 text-muted-foreground" aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className="block truncate text-sm font-medium"
            title={asset.name}
          >
            {asset.name}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {asset.size < 1024 * 1024
              ? `${Math.max(1, Math.ceil(asset.size / 1024))} KB`
              : `${(asset.size / (1024 * 1024)).toFixed(1)} MB`}{" "}
            - Uploaded
          </span>
        </span>
      </a>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Delete ${asset.name}`}
        disabled={disabled}
        onClick={onDelete}
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}
