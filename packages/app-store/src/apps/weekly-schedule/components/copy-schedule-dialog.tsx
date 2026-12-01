"use client";

import { useI18n } from "@hacado/i18n/client";
import { WeekIdentifier } from "@hacado/types/general";
import { WeekSelector } from "@hacado/ui-admin/week-selector";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@hacado/ui/alert-dialog";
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
import { getWeekIdentifier } from "@hacado/utils/time";
import { Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import React from "react";
import {
  WeeklyScheduleAdminKeys,
  WeeklyScheduleAdminNamespace,
  weeklyScheduleAdminNamespace,
} from "../translations/types";
import { copyWeeklySchedule } from "./actions";
import { getWeekDisplay } from "./utils";

type CopyScheduleDialogProps = {
  appId: string;
  week: WeekIdentifier;
  memberId?: string;
  disabled?: boolean;
  className?: string;
};

export const CopyScheduleDialog: React.FC<CopyScheduleDialogProps> = ({
  appId,
  week,
  memberId,
  disabled,
  className,
}) => {
  const t = useI18n<WeeklyScheduleAdminNamespace, WeeklyScheduleAdminKeys>(
    weeklyScheduleAdminNamespace,
  );

  const [openDialog, setOpenDialog] = React.useState(false);
  const [openConfirmDialog, setOpenConfirmDialog] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const [newWeek, setNewWeek] = React.useState(week);

  const router = useRouter();
  const todayWeek = getWeekIdentifier(new Date());

  const onConfirm = async () => {
    try {
      setLoading(true);
      await toastPromise(copyWeeklySchedule(appId, week, newWeek, memberId), {
        success: t("dialogs.copy.success"),
        error: t("statusText.request_error"),
      });

      setOpenConfirmDialog(false);
      setOpenDialog(false);

      router.push(`?week=${newWeek}`);
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const id = React.useId();

  return (
    <Dialog onOpenChange={setOpenDialog} open={openDialog}>
      <DialogTrigger asChild>
        <Button variant="primary" disabled={disabled} className={className}>
          <Copy /> {t("dialogs.copy.copySchedule")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg" overlayVariant="blur">
        <DialogHeader>
          <DialogTitle className="w-full flex flex-row justify-between items-center mt-2">
            {t("dialogs.copy.title")}
          </DialogTitle>
          <DialogDescription>
            {t("dialogs.copy.description", {
              week: getWeekDisplay(week),
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 flex flex-col gap-2 w-full overflow-auto">
          <Label htmlFor={id}>Target week</Label>
          <WeekSelector
            initialWeek={newWeek}
            onWeekChange={setNewWeek}
            minWeek={todayWeek}
          />
        </div>
        <DialogFooter className="gap-2 sm:flex-row sm:justify-between">
          <DialogClose asChild>
            <Button variant="secondary" className="w-full sm:w-auto">
              Close
            </Button>
          </DialogClose>
          <AlertDialog
            open={openConfirmDialog}
            onOpenChange={setOpenConfirmDialog}
          >
            <AlertDialogTrigger asChild>
              <Button
                variant="default"
                disabled={week === newWeek}
                className="w-full sm:w-auto"
              >
                {t("dialogs.copy.copy")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("dialogs.copy.title")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("dialogs.copy.description", {
                    week: getWeekDisplay(newWeek),
                  })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  {t("dialogs.copy.cancel")}
                </AlertDialogCancel>
                <Button
                  disabled={loading}
                  className="flex flex-row gap-1 items-center"
                  onClick={onConfirm}
                >
                  {loading && <Spinner />} <span>{t("dialogs.copy.copy")}</span>
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
