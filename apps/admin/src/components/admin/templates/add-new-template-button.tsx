"use client";
import { useCustomTextTemplatesAllowed } from "@/lib/sms/use-custom-text-templates";
import { templatesApi } from "@hacado/api-sdk/admin/templates";
import { useI18n } from "@hacado/i18n/client";
import {
  CommunicationChannel,
  communicationChannels,
} from "@hacado/types/communication";
import { TableToolbarActionLabel } from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { Combobox } from "@hacado/ui/combobox";
import { Label } from "@hacado/ui/label";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogClose as DialogClose,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useMemo } from "react";

export const AddNewTemplateButton: React.FC = () => {
  const t = useI18n("admin");
  const allowTextTemplates = useCustomTextTemplatesAllowed();
  const [type, setType] = React.useState<CommunicationChannel>("email");
  const [template, setTemplate] = React.useState<string>("");
  const [availableTemplates, setAvailableTemplates] = React.useState<
    { id: string; name: string; type: CommunicationChannel }[]
  >([]);

  const [isLoading, setIsLoading] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const router = useRouter();

  const availableTemplatesValues = useMemo(
    () => [
      {
        label: t("templates.addNew.emptyTemplate"),
        value: "",
      },
      ...availableTemplates.map((template) => ({
        label: template.name,
        value: template.id,
      })),
    ],
    [t, availableTemplates],
  );

  const fetchAvailableTemplates = async (type: CommunicationChannel) => {
    setIsLoading(true);
    const templates = await templatesApi.getTemplateTemplates(type);
    setAvailableTemplates(templates);
    setIsLoading(false);
  };

  const handleTypeChange = (value: CommunicationChannel) => {
    setType(value);
    setTemplate("");
    fetchAvailableTemplates(value);
  };

  const onOpenChange = (open: boolean) => {
    setOpen(open);
    if (!open) {
      setAvailableTemplates([]);
      setTemplate("");
    } else {
      fetchAvailableTemplates(type);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="default"
          size="sm"
          aria-label={t("templates.addNew.addNewTemplate")}
        >
          <Plus />
          <TableToolbarActionLabel>
            {t("templates.addNew.addNewTemplate")}
          </TableToolbarActionLabel>
        </Button>
      </DialogTrigger>
      <DialogContent className="w-full sm:max-w-96" overlayVariant="blur">
        <DialogHeader className="px-1">
          <DialogTitle>{t("templates.addNew.addNewTemplate")}</DialogTitle>
        </DialogHeader>
        <div className="w-full  px-1 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label>{t("templates.addNew.type")}</Label>
            <div className="flex w-full">
              <Select value={type} onValueChange={handleTypeChange}>
                <SelectTrigger className="w-full">
                  <SelectValue
                    placeholder={t("templates.addNew.selectTemplateType")}
                  />
                </SelectTrigger>
                <SelectContent side="bottom">
                  {communicationChannels
                    .filter(
                      (channel) =>
                        allowTextTemplates || channel !== "text-message",
                    )
                    .map((channel) => (
                      <SelectItem key={channel} value={channel}>
                        {t(`common.labels.channel.${channel}`)}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label>{t("templates.addNew.template")}</Label>
            <div className="flex w-full">
              <Combobox
                values={availableTemplatesValues}
                value={template}
                onItemSelect={setTemplate}
                disabled={isLoading}
              />
            </div>
          </div>
        </div>
        <DialogFooter className="px-1">
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {t("templates.addNew.close")}
            </Button>
          </DialogClose>
          <Button
            variant="default"
            disabled={!type || isLoading}
            onClick={() => {
              router.push(
                `/dashboard/templates/new/${type}${template ? `?templateId=${encodeURIComponent(template)}` : ""}`,
              );
            }}
          >
            {t("templates.addNew.addNewTemplate")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
