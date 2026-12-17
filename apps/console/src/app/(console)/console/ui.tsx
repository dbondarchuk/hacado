"use client";

import { demoUrl } from "@/lib/paths";
import { hasUnpublishedDraft, previewStatus } from "@/lib/preview-status";
import type { ProspectDemo, ProspectDemoJob } from "@/lib/types";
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
import { ContactRound, MoreHorizontal, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type ManagedDemo = ProspectDemo & { latestJob?: ProspectDemoJob | null };

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(date));
}

function Status({ demo }: { demo: ManagedDemo }) {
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
        {demo.active ? "Published" : "Draft"}
      </Badge>
      {previewStatus(demo) === "outdated" && (
        <Badge variant="warning" size="sm">
          Preview out of date
        </Badge>
      )}
      {hasUnpublishedDraft(demo) && (
        <Badge variant="warning" size="sm">
          Unpublished changes
        </Badge>
      )}
      {demo.latestJob?.status === "completed" &&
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
          aria-label={`Actions for ${demo.brief.businessName}`}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!demo.deleting && (
          <>
            <DropdownMenuItem asChild>
              <Link href={`${base}/prospects/${demo._id}`}>Edit prospect</Link>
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
          Delete prospect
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
}: {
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
    setDemos(await call(""));
  }, [call]);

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
      toast.success("Prospect deleted.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Request failed");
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
    `${demo.brief.businessName} ${demo.slug} ${demo.brief.industryTemplate} ${industryLabel(demo.brief.industryTemplate)}`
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
      onCancel={(item) => void cancelGeneration(item)}
    />
  );

  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Prospects
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Create and manage personalized demos for your prospects.
          </p>
        </div>
        <Button asChild>
          <Link href={`${base}/prospects/new`}>
            <Plus className="size-4" /> New prospect
          </Link>
        </Button>
      </div>
      <div className="mb-4 relative w-full max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search prospects"
          placeholder="Search prospects..."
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
            {query ? "No prospects found" : "No prospects yet"}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {query
              ? "Try a different search."
              : "Add your first prospect to create a personalized demo."}
          </p>
          {!query && (
            <Button asChild variant="outline" className="mt-5">
              <Link href={`${base}/prospects/new`}>
                <Plus className="size-4" /> New prospect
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
                  <TableHead>Prospect</TableHead>
                  <TableHead>Industry</TableHead>
                  <TableHead>Services</TableHead>
                  <TableHead>Status</TableHead>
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
                        href={`${base}/prospects/${demo._id}`}
                      >
                        {demo.brief.businessName}
                      </Link>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {demo.slug}
                      </div>
                    </TableCell>
                    <TableCell>
                      {industryLabel(demo.brief.industryTemplate)}
                    </TableCell>
                    <TableCell>{demo.brief.services.length}</TableCell>
                    <TableCell>
                      <Status demo={demo} />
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
                title={demo.brief.businessName}
                href={`${base}/prospects/${demo._id}`}
                status={<Status demo={demo} />}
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
                <MobileRowCardDetail label="Industry">
                  {industryLabel(demo.brief.industryTemplate)}
                </MobileRowCardDetail>
                <MobileRowCardDetail label="Services">
                  {demo.brief.services.length}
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
              Generate a draft for {selected?.brief.businessName}. Add any extra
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
            <DialogTitle>Delete prospect?</DialogTitle>
            <DialogDescription>
              This permanently deletes {deleteTarget?.brief.businessName}, its
              demo pages, uploaded files, and generation history. Published
              links will stop working.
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
              {working ? "Deleting..." : "Delete prospect"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
