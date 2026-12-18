"use client";
import type { Prospect } from "@/lib/types";
import {
  MobileRowCard,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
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
import { toast } from "@hacado/ui/sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@hacado/ui/table";
import { Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
type Row = Prospect & { demoCount: number };

export function ProspectList({
  base,
  prospects,
}: {
  base: string;
  prospects: Row[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<Row | null>(null);
  const [working, setWorking] = useState(false);
  const rows = prospects.filter((p) =>
    `${p.businessName} ${p.address?.addressLocality ?? ""} ${p.current_booking_method ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );

  async function remove() {
    if (!target) return;

    setWorking(true);
    try {
      const response = await fetch(`${base}/api/prospects/${target._id}`, {
        method: "DELETE",
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not delete prospect.");
      }

      toast.success("Prospect deleted.");
      setTarget(null);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete prospect.",
      );
    } finally {
      setWorking(false);
    }
  }

  const deleteButton = (p: Row) => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`Delete ${p.businessName}`}
      onClick={() => setTarget(p)}
    >
      <Trash2 className="size-4" />
    </Button>
  );

  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Prospects
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage prospects, outreach and demo sites.
          </p>
        </div>
        <Button asChild>
          <Link href={`${base}/prospects/new`}>
            <Plus className="size-4" /> New prospect
          </Link>
        </Button>
      </div>
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search prospects"
          placeholder="Search prospects..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>
      {!rows.length ? (
        <div className="rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
          {query
            ? "No prospects found."
            : "No prospects yet. Add a prospect to get started."}
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Prospect</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Current booking</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Demos</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p._id}>
                    <TableCell>
                      <Link
                        className="font-medium hover:underline"
                        href={`${base}/prospects/${p._id}`}
                      >
                        {p.businessName}
                      </Link>
                    </TableCell>
                    <TableCell>{p.address?.addressLocality || "-"}</TableCell>
                    <TableCell>{p.current_booking_method || "?"}</TableCell>
                    <TableCell>{p.rating ?? "?"}</TableCell>
                    <TableCell>{p.demoCount}</TableCell>
                    <TableCell>{deleteButton(p)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-3 md:hidden">
            {rows.map((p) => (
              <MobileRowCard
                key={p._id}
                title={p.businessName}
                href={`${base}/prospects/${p._id}`}
                footer={deleteButton(p)}
              >
                <MobileRowCardDetail label="City">
                  {p.address?.addressLocality || "-"}
                </MobileRowCardDetail>
                <MobileRowCardDetail label="Current booking">
                  {p.current_booking_method || "?"}
                </MobileRowCardDetail>
                <MobileRowCardDetail label="Rating">
                  {p.rating ?? "?"}
                </MobileRowCardDetail>
                <MobileRowCardDetail label="Demos">
                  {p.demoCount}
                </MobileRowCardDetail>
              </MobileRowCard>
            ))}
          </div>
        </>
      )}
      <Dialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open && !working) setTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete prospect?</DialogTitle>
            <DialogDescription>
              Permanently delete {target?.businessName}, all associated demos
              and their uploaded files. Cancel any active generation first.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={working}
              onClick={() => setTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={working}
              onClick={() => void remove()}
            >
              {working ? "Deleting..." : "Delete prospect"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
