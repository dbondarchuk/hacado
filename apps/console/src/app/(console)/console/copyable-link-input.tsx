"use client";

import { Button } from "@hacado/ui/button";
import { Input } from "@hacado/ui/input";
import { InputGroup, InputGroupInputClasses } from "@hacado/ui/input-group";
import { toast } from "@hacado/ui/sonner";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";

export function CopyableLinkInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  useEffect(() => {
    if (copiedValue === null) return;

    const timer = window.setTimeout(() => setCopiedValue(null), 1500);
    return () => window.clearTimeout(timer);
  }, [copiedValue]);

  const copied = copiedValue !== null && copiedValue === value;
  let href: string | undefined;
  try {
    const url = new URL(value.trim());
    if (url.protocol === "http:" || url.protocol === "https:") href = url.href;
  } catch {
    // Keep the open action disabled until the field contains a valid URL.
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  return (
    <InputGroup>
      {href ? (
        <Button
          asChild
          variant="outline"
          size="icon"
          className="h-9 w-9 shrink-0 rounded-r-none border-r-0"
        >
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${label} in a new tab`}
            title={`Open ${label} in a new tab`}
          >
            <ExternalLink className="size-4" />
          </a>
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-9 w-9 shrink-0 rounded-r-none border-r-0"
          disabled
          aria-label={`Open ${label} in a new tab`}
        >
          <ExternalLink className="size-4" />
        </Button>
      )}
      <Input
        id={id}
        type="url"
        pattern="https?://.+"
        maxLength={2048}
        className={`${InputGroupInputClasses({ variant: "both" })} min-w-0`}
        value={value}
        onChange={(event) => {
          setCopiedValue(null);
          onChange(event.target.value);
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-9 w-9 shrink-0 rounded-l-none border-l-0"
        disabled={!value.trim()}
        onClick={() => void copy()}
        aria-label={copied ? `${label} copied` : `Copy ${label}`}
        title={copied ? "Copied" : `Copy ${label}`}
      >
        {copied ? (
          <Check className="size-4 text-green-600" />
        ) : (
          <Copy className="size-4" />
        )}
      </Button>
    </InputGroup>
  );
}
