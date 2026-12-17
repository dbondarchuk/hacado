"use client";

import { Button } from "@hacado/ui/button";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import { toast } from "@hacado/ui/sonner";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Plus, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { LocalFilePreview } from "./local-file-preview";

export function AddProspectFileDialog({
  onFile,
  onUrl,
  disabled,
}: {
  onFile: (file: File) => void;
  onUrl: (url: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<"file" | "url">("file");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const changeOpen = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      setSource("file");
      setFile(null);
      setUrl("");
    }
  }, []);

  function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (source === "file") {
      if (!file) {
        toast.error("Choose a file to add.");
        return;
      }

      if (!file.size || file.size > 10 * 1024 * 1024) {
        toast.error("Choose a file between 1 byte and 10 MB.");
        return;
      }

      onFile(file);
    } else {
      const value = url.trim();
      try {
        const parsed = new URL(value);
        if (
          !["http:", "https:"].includes(parsed.protocol) ||
          parsed.username ||
          parsed.password ||
          value.length > 2048
        ) {
          throw new Error();
        }
      } catch {
        toast.error("Enter a valid HTTP or HTTPS file URL.");
        return;
      }

      onUrl(value);
    }

    changeOpen(false);
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={changeOpen}>
      <DialogPrimitive.Trigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => changeOpen(true)}
        >
          <Plus className="size-4" /> Add file
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border bg-background p-6 text-foreground shadow-lg">
          <div className="space-y-1.5 text-left">
            <DialogPrimitive.Title className="text-xl font-semibold leading-none tracking-tight">
              Add file
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-base text-muted-foreground">
              Choose a file or enter a URL. It will be saved when you save the
              prospect.
            </DialogPrimitive.Description>
          </div>
          <form onSubmit={add} className="mt-4 space-y-5">
            <div
              role="group"
              aria-label="File source"
              className="flex gap-1 rounded-lg bg-muted p-1"
            >
              <Button
                type="button"
                variant={source === "file" ? "secondary" : "ghost"}
                className="flex-1"
                aria-pressed={source === "file"}
                onClick={() => {
                  setSource("file");
                }}
              >
                Upload file
              </Button>
              <Button
                type="button"
                variant={source === "url" ? "secondary" : "ghost"}
                className="flex-1"
                aria-pressed={source === "url"}
                onClick={() => {
                  setSource("url");
                }}
              >
                Import from URL
              </Button>
            </div>
            {source === "file" ? (
              <div className="space-y-3">
                <Label htmlFor="prospect-file">File</Label>
                <Input
                  ref={inputRef}
                  id="prospect-file"
                  type="file"
                  onChange={(event) => {
                    setFile(event.target.files?.[0] ?? null);
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  Up to 10 MB per file.
                </p>
                {file && (
                  <LocalFilePreview
                    file={file}
                    onRemove={() => {
                      setFile(null);
                      if (inputRef.current) inputRef.current.value = "";
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <Label htmlFor="prospect-file-url">File URL</Label>
                <Input
                  id="prospect-file-url"
                  type="text"
                  inputMode="url"
                  maxLength={2048}
                  placeholder="https://example.com/photo.jpg"
                  value={url}
                  onChange={(event) => {
                    setUrl(event.target.value);
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  The file will be copied into prospect storage.
                </p>
              </div>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => changeOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Add file</Button>
            </div>
          </form>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-4 top-4"
            aria-label="Close"
            onClick={() => changeOpen(false)}
          >
            <X className="size-4" />
          </Button>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
