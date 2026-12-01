"use client";

import { TableToolbarActionLabel } from "@hacado/ui-admin/data-table";
import { Link } from "@hacado/ui/link";
import { Plus } from "lucide-react";

export function CatalogAddButton({
  href,
  label,
  standalone = false,
}: {
  href: string;
  label: string;
  /** Use outside the table toolbar (e.g. empty state). */
  standalone?: boolean;
}) {
  return (
    <Link
      button
      href={href}
      size={standalone ? "md" : "sm"}
      variant="default"
      aria-label={label}
    >
      <Plus className="h-4 w-4" />
      {standalone ? (
        label
      ) : (
        <TableToolbarActionLabel>{label}</TableToolbarActionLabel>
      )}
    </Link>
  );
}
