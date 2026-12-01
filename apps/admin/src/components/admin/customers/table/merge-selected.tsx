"use client";

import { customersApi } from "@hacado/api-sdk/admin/customers";
import { useI18n } from "@hacado/i18n/client";
import { CustomerListModel } from "@hacado/types/customers";
import { CustomerSelector } from "@hacado/ui-admin/customer-selector";
import { Button } from "@hacado/ui/button";
import { Label } from "@hacado/ui/label";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogClose as DialogClose,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogDescription as DialogDescription,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { Merge } from "lucide-react";
import { useRouter } from "next/navigation";
import React from "react";

export const MergeSelectedCustomersButton: React.FC<{
  selected: CustomerListModel[];
}> = ({ selected }) => {
  const t = useI18n("admin");
  const [isLoading, setIsLoading] = React.useState(false);
  const [isOpen, setIsOpen] = React.useState(false);
  const [targetCustomerId, setTargetCustomerId] = React.useState<string>();

  const router = useRouter();
  const action = async () => {
    if (!targetCustomerId) return;

    try {
      setIsLoading(true);

      await toastPromise(
        customersApi.mergeCustomers(
          targetCustomerId,
          selected.map((customer) => customer._id),
        ),
        {
          success: t("customers.table.merge.success"),
          error: t("customers.table.merge.error"),
        },
      );

      router.refresh();
      setIsOpen(false);
    } catch (error: any) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog onOpenChange={setIsOpen} open={isOpen}>
      <DialogTrigger asChild>
        <Button
          variant="secondary"
          aria-label={t("customers.table.actions.merge")}
          disabled={isLoading || !selected || !selected.length}
        >
          {isLoading && <Spinner />}
          <Merge className="h-4 w-4" />
          <span>{t("customers.table.actions.merge")}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("customers.table.merge.selectedCount", {
              count: selected.length,
            })}
          </DialogTitle>
          <DialogDescription>
            {t("customers.table.merge.description")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-2">
          <Label>{t("customers.table.merge.targetCustomer")}</Label>
          <CustomerSelector
            onItemSelect={setTargetCustomerId}
            value={targetCustomerId}
            className="w-full"
          />
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {t("customers.table.merge.cancel")}
            </Button>
          </DialogClose>
          <Button
            onClick={action}
            variant="default"
            disabled={!targetCustomerId}
          >
            {isLoading && <Spinner />}
            <span>{t("customers.table.merge.confirm")}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
