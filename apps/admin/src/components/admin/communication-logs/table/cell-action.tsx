"use client";

import { communicationLogsApi } from "@hacado/api-sdk/admin/communication-logs";
import { useI18n } from "@hacado/i18n/client";
import { CommunicationLog } from "@hacado/types/communication";
import { CommunicationLogPayloadDialog } from "@hacado/ui-admin-kit/communications";
import { useAuth } from "@hacado/ui-admin/context";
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
import { hasPermission } from "@hacado/utils/permissions";
import { Braces, MoreHorizontal, Trash } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface CellActionProps {
  log: CommunicationLog;
}

export const CellAction: React.FC<CellActionProps> = ({ log }) => {
  const t = useI18n("admin");
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);
  const { user } = useAuth();
  const canClear = hasPermission(user, "communication", "readAll");

  const onConfirmClear = async () => {
    try {
      setLoading(true);

      await toastPromise(
        communicationLogsApi.clearSelectedCommunicationLogs([log._id]),
        {
          success: t("communicationLogs.selectedLogsCleared"),
          error: t("common.toasts.error"),
        },
      );

      setClearOpen(false);
      router.refresh();
    } catch (error: unknown) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {log.hasPayloadData ? (
        <CommunicationLogPayloadDialog
          logId={log._id}
          channel={log.channel}
          mode="data"
          title={t("communicationLogs.table.actions.logData")}
          open={dataOpen}
          onOpenChange={setDataOpen}
        />
      ) : null}
      <AlertModal
        isOpen={clearOpen}
        onClose={() => setClearOpen(false)}
        onConfirm={onConfirmClear}
        loading={loading}
        title={t("communicationLogs.clearSelectedTitle")}
        description={t("communicationLogs.clearSelectedDescription")}
        continueButton={t("communicationLogs.clearSelected")}
      />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0">
            <span className="sr-only">
              {t("communicationLogs.table.actions.openMenu")}
            </span>
            <MoreHorizontal className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>
            {t("communicationLogs.table.actions.actions")}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {log.hasPayloadData ? (
            <DropdownMenuItem onClick={() => setDataOpen(true)}>
              <Braces className="size-3.5" />
              {t("communicationLogs.table.actions.viewData")}
            </DropdownMenuItem>
          ) : null}
          {canClear ? (
            <DropdownMenuItem onClick={() => setClearOpen(true)}>
              <Trash className="size-3.5" />
              {t("communicationLogs.table.actions.clear")}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};
