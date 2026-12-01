"use client";

import { useI18n } from "@hacado/i18n/client";
import { TableToolbarActionLabel } from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { ShoppingCart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SellPackageDialog } from "../sell-dialog";

export function SellPackageButton({
  standalone = false,
}: {
  /** Use outside the table toolbar (e.g. empty state). */
  standalone?: boolean;
}) {
  const t = useI18n("admin");
  const router = useRouter();
  const [sellOpen, setSellOpen] = useState(false);
  const label = t("catalog.packages.sell");

  return (
    <>
      <Button
        type="button"
        size={standalone ? "md" : "sm"}
        variant="default"
        onClick={() => setSellOpen(true)}
        aria-label={label}
      >
        <ShoppingCart />
        {standalone ? (
          label
        ) : (
          <TableToolbarActionLabel>{label}</TableToolbarActionLabel>
        )}
      </Button>
      <SellPackageDialog
        open={sellOpen}
        onOpenChange={setSellOpen}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
