"use client";

import { demoUrl } from "@/lib/paths";
import { hasUnpublishedDraft, previewStatus } from "@/lib/preview-status";
import type {
  Prospect,
  ProspectDemo,
  ProspectDemoJob,
  ProspectService,
} from "@/lib/types";
import { useI18n } from "@hacado/i18n/client";
import { businessIndustryDefinitions } from "@hacado/types/utils";
import {
  MobileRowCard,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@hacado/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Input } from "@hacado/ui/input";
import { toast } from "@hacado/ui/sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@hacado/ui/table";
import { Textarea } from "@hacado/ui/textarea";
import {
  ContactRound,
  ExternalLink,
  MoreHorizontal,
  Plus,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type ManagedDemo = ProspectDemo & { latestJob?: ProspectDemoJob | null };

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(date));
}

function PrimaryColor({ demo }: { demo: ManagedDemo }) {
  const color = demo.settings.styling?.colors?.find(
    (item) => item.type === "primary",
  )?.value;

  if (!color) return <span className="text-muted-foreground">Default</span>;

  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className="size-4 shrink-0 rounded-full border"
        style={{ backgroundColor: color }}
      />
      <span>{color.toUpperCase()}</span>
    </span>
  );
}

function paymentLabel(demo: ManagedDemo) {
  const payment = demo.settings.demoPayment;
  if (!payment) return "Off";
  if (payment.mode === "full") return "Full payment";
  if (payment.mode === "percentage") return `${payment.amount}% deposit`;

  return `${payment.currency} ${payment.amount} deposit`;
}

function DemoLinks({
  demo,
  base,
  origin,
  demoBaseDomain,
  demoOrigin,
}: {
  demo: ManagedDemo;
  base: string;
  origin: string;
  demoBaseDomain?: string;
  demoOrigin?: string;
}) {
  if (
    demo.deleting ||
    (!demo.draft && !(demo.active && demo.published && origin))
  ) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {demo.draft && (
        <Link
          className="text-primary underline"
          href={`${base}/preview/${demo._id}`}
          target="_blank"
          rel="noreferrer"
        >
          Preview<span className="sr-only"> {demo.slug}</span>
        </Link>
      )}
      {demo.active && demo.published && origin && (
        <a
          className="text-primary underline"
          href={demoUrl(origin, demo.slug, demoBaseDomain, demoOrigin)}
          target="_blank"
          rel="noreferrer"
        >
          <span className="flex items-center gap-1">
            <span>
              Published<span className="sr-only"> {demo.slug}</span>
            </span>
            <ExternalLink className="size-3 shrink-0" />
          </span>
        </a>
      )}
    </div>
  );
}

function Status({
  demo,
  prospect,
  services,
}: {
  demo: ManagedDemo;
  prospect: Prospect;
  services: ProspectService[];
}) {
  if (demo.deleting) {
    return (
      <Badge variant="warning" size="sm">
        Deletion incomplete
      </Badge>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge variant={demo.active ? "success" : "secondary"} size="sm">
        {demo.active ? "Published" : demo.draft ? "Draft" : "No draft"}
      </Badge>
      {previewStatus(demo, prospect, services) === "outdated" && (
        <Badge variant="warning" size="sm">
          Preview out of date
        </Badge>
      )}
      {hasUnpublishedDraft(demo) && (
        <Badge variant="warning" size="sm">
          Unpublished changes
        </Badge>
      )}
      {demo.draft &&
        demo.latestJob?.status === "completed" &&
        !!demo.latestJob.qualityNotes?.length && (
          <Badge variant="warning" size="sm">
            Review suggestions
          </Badge>
        )}
      {demo.latestJob &&
        ["queued", "running", "failed", "cancelled"].includes(
          demo.latestJob.status,
        ) && (
          <Badge
            variant={demo.latestJob.status === "failed" ? "error" : "warning"}
            size="sm"
          >
            {demo.latestJob.status === "cancelled"
              ? "Cancelled"
              : demo.latestJob.status === "failed"
                ? "Generation failed"
                : demo.latestJob.status === "queued"
                  ? "Queued"
                  : "Generating"}
          </Badge>
        )}
    </div>
  );
}

function Actions({
  demo,
  base,
  onGenerate,
  onAction,
  onCopy,
  onDelete,
  onDiscard,
  onCancel,
  origin,
  demoBaseDomain,
  demoOrigin,
}: {
  demo: ManagedDemo;
  base: string;
  onGenerate: (demo: ManagedDemo) => void;
  onAction: (id: string, action: "publish" | "deactivate") => void;
  onCopy: (demo: ManagedDemo) => void;
  onDelete: (demo: ManagedDemo) => void;
  onDiscard: (demo: ManagedDemo) => void;
  onCancel: (demo: ManagedDemo) => void;
  origin: string;
  demoBaseDomain?: string;
  demoOrigin?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${demo.slug}`}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!demo.deleting && (
          <>
            <DropdownMenuItem asChild>
              <Link href={`${base}/demos/${demo._id}`}>Edit demo</Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => onGenerate(demo)}
              disabled={
                demo.latestJob?.status === "queued" ||
                demo.latestJob?.status === "running"
              }
            >
              {demo.draft ? "Revise demo" : "Generate demo"}
            </DropdownMenuItem>
            {(demo.latestJob?.status === "queued" ||
              demo.latestJob?.status === "running") && (
              <DropdownMenuItem onSelect={() => onCancel(demo)}>
                Cancel generation
              </DropdownMenuItem>
            )}
            {demo.draft && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={`${base}/preview/${demo._id}`}>
                    Preview draft
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`${base}/editor/${demo._id}`}>Edit pages</Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => onAction(demo._id, "publish")}
                >
                  Publish
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => onDiscard(demo)}
                  disabled={
                    demo.latestJob?.status === "queued" ||
                    demo.latestJob?.status === "running"
                  }
                >
                  Discard draft
                </DropdownMenuItem>
              </>
            )}
            {demo.active && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <a
                    href={
                      origin
                        ? demoUrl(origin, demo.slug, demoBaseDomain, demoOrigin)
                        : "#"
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open demo
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onCopy(demo)}>
                  Copy demo link
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => onAction(demo._id, "deactivate")}
                >
                  Deactivate
                </DropdownMenuItem>
              </>
            )}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onSelect={() => onDelete(demo)}
        >
          Delete demo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DemoManager({
  initialDemos,
  base,
  demoBaseDomain,
  demoOrigin,
  prospectId,
  prospect,
  services,
}: {
  services: ProspectService[];
  prospectId: string;
  prospect: Prospect;
  initialDemos: ManagedDemo[];
  base: string;
  demoBaseDomain?: string;
  demoOrigin?: string;
}) {
  const t = useI18n("ui");
  const industryLabel = (value: string) => {
    const industry = businessIndustryDefinitions.find(
      (item) => item.id === value,
    );

    return industry ? t(`industry.${industry.id}`) : value;
  };

  const [demos, setDemos] = useState(initialDemos);
  const [query, setQuery] = useState("");
  const [origin, setOrigin] = useState("");
  const [selected, setSelected] = useState<ManagedDemo | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedDemo | null>(null);
  const [discardTarget, setDiscardTarget] = useState<ManagedDemo | null>(null);
  const [instruction, setInstruction] = useState("");
  const [working, setWorking] = useState(false);
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const call = useCallback(
    async (path: string, init?: RequestInit) => {
      const response = await fetch(`${base}/api/demos${path}`, {
        ...init,
        headers: { "content-type": "application/json" },
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Request failed");

      return data;
    },
    [base],
  );

  const refresh = useCallback(async () => {
    setDemos(
      await fetch(`${base}/api/prospects/${prospectId}/demos`).then(
        async (response) => {
          if (!response.ok) throw new Error("Could not refresh demos");

          return response.json();
        },
      ),
    );
  }, [base, prospectId]);

  const pending = demos.some(
    (demo) =>
      demo.latestJob?.status === "queued" ||
      demo.latestJob?.status === "running",
  );

  useEffect(() => {
    if (!pending) return;

    const timer = window.setInterval(() => {
      void refresh().catch(() =>
        toast.error("Could not refresh generation status.", {
          id: "generation-refresh",
        }),
      );
    }, 3000);

    return () => window.clearInterval(timer);
  }, [pending, refresh]);

  async function act(
    id: string,
    action: "generate" | "publish" | "deactivate",
  ) {
    setWorking(true);
    try {
      await call(`/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify(action === "generate" ? { instruction } : {}),
      });

      await refresh();
      setSelected(null);
      setInstruction("");
      toast.success(
        action === "generate"
          ? "Generation queued. This may take several minutes."
          : action === "publish"
            ? "Demo published."
            : "Demo deactivated.",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Request failed");
    } finally {
      setWorking(false);
    }
  }

  async function copy(demo: ManagedDemo) {
    try {
      await navigator.clipboard.writeText(
        demoUrl(origin, demo.slug, demoBaseDomain, demoOrigin),
      );

      toast.success("Demo link copied.");
    } catch {
      toast.error(
        "Could not copy the link. Open the demo to copy it from the address bar.",
      );
    }
  }

  async function deleteProspect() {
    if (!deleteTarget) return;

    setWorking(true);
    try {
      await call(`/${deleteTarget._id}`, { method: "DELETE" });
      setDemos((items) =>
        items.filter((item) => item._id !== deleteTarget._id),
      );

      setDeleteTarget(null);
      toast.success("Demo deleted.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Request failed");
    } finally {
      setWorking(false);
    }
  }

  async function discardDraft() {
    if (!discardTarget) return;

    setWorking(true);
    try {
      await call(`/${discardTarget._id}/draft`, { method: "DELETE" });
      await refresh();
      setDiscardTarget(null);
      toast.success(
        "Draft discarded. You can generate a new demo from scratch.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not discard draft.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function cancelGeneration(demo: ManagedDemo) {
    if (!demo.latestJob) return;

    try {
      await call(`/jobs/${demo.latestJob._id}/cancel`, { method: "POST" });
      await refresh();
      toast.success("Generation cancelled.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Request failed");
    }
  }

  const filtered = demos.filter((demo) =>
    `${prospect.businessName} ${demo.slug} ${prospect.industry ?? ""} ${industryLabel(prospect.industry ?? "")}`
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );

  const actions = (demo: ManagedDemo) => (
    <Actions
      demo={demo}
      base={base}
      origin={origin}
      demoBaseDomain={demoBaseDomain}
      demoOrigin={demoOrigin}
      onGenerate={(item) => {
        setInstruction("");
        setSelected(item);
      }}
      onAction={(id, action) => {
        void act(id, action);
      }}
      onCopy={(item) => {
        void copy(item);
      }}
      onDelete={(item) => {
        setDeleteTarget(item);
      }}
      onDiscard={setDiscardTarget}
      onCancel={(item) => void cancelGeneration(item)}
    />
  );

  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Demo sites</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Create and manage a personalized demo for this prospect.
          </p>
        </div>
        <Button asChild>
          <Link href={`${base}/demos/new?prospectId=${prospectId}`}>
            <Plus className="size-4" /> New demo
          </Link>
        </Button>
      </div>
      <div className="mb-4 relative w-full max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search demos"
          placeholder="Search demos..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center">
          <div className="mb-4 rounded-full bg-muted p-3">
            <ContactRound className="size-5 text-muted-foreground" />
          </div>
          <h2 className="font-semibold">
            {query ? "No demos found" : "No demos yet"}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {query
              ? "Try a different search."
              : "Create a personalized demo for this prospect."}
          </p>
          {!query && (
            <Button asChild variant="outline" className="mt-5">
              <Link href={`${base}/demos/new?prospectId=${prospectId}`}>
                <Plus className="size-4" /> New demo
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Demo</TableHead>
                  <TableHead>Primary color</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Links</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="w-14">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((demo) => (
                  <TableRow key={demo._id}>
                    <TableCell>
                      <Link
                        className="font-medium hover:underline"
                        href={`${base}/demos/${demo._id}`}
                      >
                        {prospect.businessName}
                      </Link>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {demo.slug}
                      </div>
                    </TableCell>
                    <TableCell>
                      <PrimaryColor demo={demo} />
                    </TableCell>
                    <TableCell>{paymentLabel(demo)}</TableCell>
                    <TableCell>
                      <Status
                        demo={demo}
                        prospect={prospect}
                        services={services}
                      />
                      {demo.latestJob?.status === "completed" &&
                        demo.latestJob.qualityNotes?.map((note, index) => (
                          <p
                            key={index}
                            className="mt-1 max-w-64 text-xs text-muted-foreground"
                          >
                            {note}
                          </p>
                        ))}
                      {demo.latestJob?.status === "failed" &&
                        demo.latestJob.error && (
                          <p className="mt-1 max-w-64 text-xs text-destructive">
                            {demo.latestJob.error}
                          </p>
                        )}
                    </TableCell>
                    <TableCell>
                      <DemoLinks
                        demo={demo}
                        base={base}
                        origin={origin}
                        demoBaseDomain={demoBaseDomain}
                        demoOrigin={demoOrigin}
                      />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(demo.updatedAt)}
                    </TableCell>
                    <TableCell>{actions(demo)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-3 md:hidden">
            {filtered.map((demo) => (
              <MobileRowCard
                key={demo._id}
                title={prospect.businessName}
                href={`${base}/demos/${demo._id}`}
                status={
                  <Status demo={demo} prospect={prospect} services={services} />
                }
                footer={
                  <>
                    <span className="text-xs text-muted-foreground">
                      Updated {formatDate(demo.updatedAt)}
                    </span>
                    {actions(demo)}
                  </>
                }
              >
                <MobileRowCardDetail label="Subdomain">
                  {demo.slug}
                </MobileRowCardDetail>
                <MobileRowCardDetail label="Primary color">
                  <PrimaryColor demo={demo} />
                </MobileRowCardDetail>
                <MobileRowCardDetail label="Payment">
                  {paymentLabel(demo)}
                </MobileRowCardDetail>
                <MobileRowCardDetail label="Links">
                  <DemoLinks
                    demo={demo}
                    base={base}
                    origin={origin}
                    demoBaseDomain={demoBaseDomain}
                    demoOrigin={demoOrigin}
                  />
                </MobileRowCardDetail>
                {demo.latestJob?.status === "completed" &&
                  demo.latestJob.qualityNotes?.map((note, index) => (
                    <p key={index} className="text-xs text-muted-foreground">
                      {note}
                    </p>
                  ))}
                {demo.latestJob?.status === "failed" &&
                  demo.latestJob.error && (
                    <p className="text-xs text-destructive">
                      {demo.latestJob.error}
                    </p>
                  )}
              </MobileRowCard>
            ))}
          </div>
        </>
      )}
      <Dialog
        open={!!discardTarget}
        onOpenChange={(open) => {
          if (!open && !working) setDiscardTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard draft?</DialogTitle>
            <DialogDescription>
              This permanently discards the draft pages for{" "}
              {discardTarget?.slug}. The next generation will start from
              scratch. Any published site and demo settings will remain
              available.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={working}
              onClick={() => setDiscardTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={working}
              onClick={() => void discardDraft()}
            >
              {working ? "Discarding..." : "Discard draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open && !working) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selected?.draft ? "Revise demo" : "Generate demo"}
            </DialogTitle>
            <DialogDescription>
              Generate a draft for {prospect.businessName}. Add any extra
              direction for this generation.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label="Generation instructions"
            maxLength={10000}
            placeholder="Optional instructions..."
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSelected(null)}
              disabled={working}
            >
              Cancel
            </Button>
            <Button
              onClick={() => selected && void act(selected._id, "generate")}
              disabled={working}
            >
              {working ? "Starting..." : "Generate draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !working) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete demo?</DialogTitle>
            <DialogDescription>
              This permanently deletes {deleteTarget?.slug}, its demo pages and
              generation history. Published links will stop working.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={working}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void deleteProspect()}
              disabled={working}
            >
              {working ? "Deleting..." : "Delete demo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
