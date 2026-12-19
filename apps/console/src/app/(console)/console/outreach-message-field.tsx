"use client";

import type { OutreachRequest } from "@/lib/outreach";
import { SwitchCard } from "@hacado/ui-admin/switch-card";
import { Button } from "@hacado/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@hacado/ui/dialog";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import { toast } from "@hacado/ui/sonner";
import { Textarea } from "@hacado/ui/textarea";
import {
  TextareaGroup,
  TextareaGroupFooter,
  textareaGroupControlClassName,
} from "@hacado/ui/textarea-group";
import { Check, Copy, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

export function OutreachMessageField({
  base,
  prospectId,
  value,
  onChange,
  context,
}: {
  base: string;
  prospectId: string;
  value: string;
  onChange: (value: string, openerVariant?: string) => void;
  context: () => Pick<
    OutreachRequest,
    "business" | "services" | "openerVariant" | "notes"
  >;
}) {
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [includeDiscount, setIncludeDiscount] = useState(false);
  const [draftDiscount, setDraftDiscount] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [subject, setSubject] = useState<string | undefined>();
  const [openerVariant, setOpenerVariant] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;

    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function closeDialog() {
    setOpen(false);
    setDraft(null);
    setSubject(undefined);
    setOpenerVariant("");
    setInstruction("");
    setIncludeDiscount(false);
    setDraftDiscount(null);
  }

  async function generate() {
    setLoading(true);
    try {
      const response = await fetch(
        `${base}/api/prospects/${prospectId}/outreach/generate`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...context(),
            instruction,
            includeDiscount,
            currentMessage: draft ?? value,
          }),
        },
      );

      const result = await response.json().catch(() => ({}));
      if (
        !response.ok ||
        typeof result.message !== "string" ||
        !["A", "B", "C"].includes(result.opener_variant)
      ) {
        throw new Error(result.error || "Could not generate a message.");
      }

      setDraft(result.message);
      setDraftDiscount(includeDiscount);
      setSubject(
        typeof result.subject === "string" ? result.subject : undefined,
      );

      setOpenerVariant(result.opener_variant);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not generate a message.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      toast.error("Could not copy the message.");
    }
  }

  return (
    <div className="space-y-2">
      <TextareaGroup>
        <Textarea
          id="prospect-message"
          className={`${textareaGroupControlClassName} min-h-28`}
          maxLength={10000}
          value={value}
          onChange={(event) => {
            setCopied(false);
            onChange(event.target.value);
          }}
        />
        <TextareaGroupFooter>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setOpen(true)}
          >
            <Sparkles className="size-4" /> Ask Avo
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!value.trim()}
            onClick={() => void copyMessage()}
          >
            {copied ? (
              <Check className="size-4 text-green-600" />
            ) : (
              <Copy className="size-4" />
            )}
          </Button>
        </TextareaGroupFooter>
      </TextareaGroup>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!loading) {
            if (next) setOpen(true);
            else closeDialog();
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ask Avo to draft an outreach message</DialogTitle>
            <DialogDescription>
              Avo will use this prospect's business details, services and opener
              variant to write an Instagram message. Add instructions to use a
              different channel or style.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="outreach-instruction">
              Additional instructions (optional)
            </Label>
            <Textarea
              id="outreach-instruction"
              maxLength={4000}
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
              placeholder="For example, write an email instead, or mention a particular service"
            />
          </div>
          <SwitchCard
            label="Offer WELCOME20"
            description="20% off Solo or Studio for 6 months"
            checked={includeDiscount}
            disabled={loading}
            onCheckedChange={setIncludeDiscount}
          />
          {draft !== null && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Opener variant: {openerVariant}
              </p>
              {draftDiscount !== includeDiscount && (
                <p className="text-sm text-muted-foreground">
                  Regenerate the message to apply the updated discount setting.
                </p>
              )}
              {subject !== undefined && (
                <div className="space-y-2">
                  <Label htmlFor="outreach-subject">Email subject</Label>
                  <Input
                    id="outreach-subject"
                    maxLength={300}
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                  />
                </div>
              )}
              <Label htmlFor="outreach-draft">Message preview</Label>
              <Textarea
                id="outreach-draft"
                className="min-h-32"
                maxLength={10000}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={closeDialog}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={loading}
              onClick={generate}
              variant={!loading && draft ? "secondary" : "default"}
            >
              {loading
                ? "Generating..."
                : draft !== null
                  ? "Regenerate"
                  : "Generate message"}
            </Button>
            {draft !== null && (
              <Button
                type="button"
                disabled={
                  loading || !draft.trim() || draftDiscount !== includeDiscount
                }
                onClick={() => {
                  const message = subject?.trim()
                    ? `Subject: ${subject.trim()}\n\n${draft}`
                    : draft;

                  if (message.length > 10000) {
                    toast.error(
                      "The subject and message must be 10,000 characters or fewer.",
                    );

                    return;
                  }

                  setCopied(false);
                  onChange(message, openerVariant);
                  closeDialog();
                  toast.success("Draft added. Review and save your changes.");
                }}
              >
                Accept message
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
