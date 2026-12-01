"use client";
import { giftCardsApi } from "@hacado/api-sdk/admin/gift-cards";
import { AvailableApps } from "@hacado/app-store";
import { useI18n } from "@hacado/i18n/client";
import { GiftCardListModel } from "@hacado/types/booking";
import { AlertModal } from "@hacado/ui/alert-modal";
import { Button } from "@hacado/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { toastPromise } from "@hacado/ui/sonner";
import {
  Edit,
  MoreHorizontal,
  ToggleLeft,
  ToggleRight,
  Trash,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface CellActionProps {
  giftCard: GiftCardListModel;
}

export const CellAction: React.FC<CellActionProps> = ({ giftCard }) => {
  const t = useI18n("admin");
  const tAll = useI18n();
  const [loading, setLoading] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const router = useRouter();
  const isActive = giftCard.status === "active";

  const onConfirmDelete = async () => {
    try {
      setLoading(true);

      await toastPromise(giftCardsApi.deleteGiftCard(giftCard._id), {
        success: t("catalog.giftCards.table.cellAction.giftCardDeleted", {
          code: giftCard.code,
        }),
        error: t("common.toasts.error"),
      });

      setIsDeleteOpen(false);
      router.refresh();
    } catch (error: any) {
      setLoading(false);
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const onSetStatus = async (status: "active" | "inactive") => {
    try {
      setLoading(true);
      await toastPromise(giftCardsApi.setGiftCardStatus(giftCard._id, status), {
        success:
          status === "active"
            ? t("catalog.giftCards.table.cellAction.giftCardSetActive", {
                code: giftCard.code,
              })
            : t("catalog.giftCards.table.cellAction.giftCardSetInactive", {
                code: giftCard.code,
              }),
        error: t("common.toasts.error"),
      });

      router.refresh();
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const canActivate =
    !isActive &&
    !(
      giftCard.payment?.method === "payment-link" &&
      (giftCard.payment?.status === "pending" ||
        giftCard.payment?.status === "cancelled")
    );

  const canDelete =
    !giftCard.paymentsCount &&
    giftCard.payment?.method !== "online" &&
    !(
      giftCard.payment?.method === "payment-link" &&
      giftCard.payment?.status === "paid"
    );

  return (
    <>
      <AlertModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={onConfirmDelete}
        loading={loading}
      />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0">
            <span className="sr-only">{t("common.openMenu")}</span>
            <MoreHorizontal className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>
            {t("catalog.giftCards.table.cellAction.actions")}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link
              href={`/dashboard/catalog/gift-cards/${giftCard._id}`}
              className="text-foreground"
            >
              <Edit className="size-3.5" />{" "}
              {t("catalog.giftCards.table.cellAction.update")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {canActivate && (
            <DropdownMenuItem onClick={() => onSetStatus("active")}>
              <ToggleRight className="size-3.5" />{" "}
              {t("catalog.giftCards.table.cellAction.setActive")}
            </DropdownMenuItem>
          )}
          {isActive && (
            <DropdownMenuItem onClick={() => onSetStatus("inactive")}>
              <ToggleLeft className="size-3.5" />{" "}
              {t("catalog.giftCards.table.cellAction.setInactive")}
            </DropdownMenuItem>
          )}
          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setIsDeleteOpen(true)}
                disabled={!!giftCard.source?.appId}
              >
                <Trash className="size-3.5" />{" "}
                {giftCard.source?.appId
                  ? t("catalog.giftCards.table.cellAction.deleteFromSource", {
                      code: giftCard.code,
                      appName: tAll.has(
                        AvailableApps[giftCard.source?.appName]?.displayName,
                      )
                        ? tAll(
                            AvailableApps[giftCard.source?.appName]
                              ?.displayName,
                          )
                        : giftCard.source?.appName,
                    })
                  : t("catalog.giftCards.table.cellAction.delete")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};
