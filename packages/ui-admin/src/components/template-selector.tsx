import { templatesApi } from "@hacado/api-sdk/admin/templates";
import { useI18n } from "@hacado/i18n/client";
import { CommunicationChannel } from "@hacado/types/communication";
import { TemplateListModel } from "@hacado/types/templates";
import { cn } from "@hacado/ui/cn";
import { Combobox, IComboboxItem } from "@hacado/ui/combobox";
import React from "react";
import { toast } from "sonner";

const getTemplates = async (type: CommunicationChannel) => {
  const { items } = await templatesApi.getTemplates({
    type: [type],
    limit: 10000000,
  });

  return items;
};

const checkTemplateSearch = (template: TemplateListModel, query: string) => {
  const search = query.toLocaleLowerCase();
  return template.name.toLocaleLowerCase().includes(search);
};

type BaseTemplateSelectorProps = {
  type: CommunicationChannel;
  value?: string;
  disabled?: boolean;
  className?: string;
  onValueChange?: (template?: TemplateListModel) => void;
};

type ClearableTemplateSelectorProps = {
  onItemSelect?: (value: string | undefined) => void;
  allowClear: true;
};

type NonClearableTemplateSelectorProps = {
  onItemSelect?: (value: string) => void;
  allowClear?: false;
};

export type TemplateSelectorProps = BaseTemplateSelectorProps &
  (ClearableTemplateSelectorProps | NonClearableTemplateSelectorProps);

export const TemplateSelector = React.forwardRef<
  HTMLButtonElement,
  TemplateSelectorProps
>(
  (
    {
      type,
      disabled,
      className,
      value,
      onItemSelect,
      onValueChange,
      allowClear,
      ...rest
    },
    ref,
  ) => {
    const t = useI18n("ui");
    const [templates, setTemplates] = React.useState<TemplateListModel[]>([]);
    const [isLoading, setIsLoading] = React.useState(false);

    React.useEffect(() => {
      const fn = async () => {
        try {
          setIsLoading(true);
          const templates = await getTemplates(type);
          setTemplates(templates);
        } catch (error) {
          console.error(error);
          toast.error(t("templateSelector.requestFailed"));
          setTemplates([]);
        } finally {
          setIsLoading(false);
        }
      };

      fn();
    }, [type]);

    const onValueChangeRef = React.useRef(onValueChange);
    onValueChangeRef.current = onValueChange;

    React.useEffect(() => {
      onValueChangeRef.current?.(
        value
          ? templates.find((template) => template._id === value)
          : undefined,
      );
    }, [value, templates]);

    const templateValues = (templates: TemplateListModel[]): IComboboxItem[] =>
      (templates || []).map((template) => {
        return {
          value: template._id,
          shortLabel: template.name,
          label: template.name,
        };
      });

    return (
      // @ts-ignore Allow clear passthrough
      <Combobox
        {...rest}
        ref={ref}
        allowClear={allowClear}
        disabled={disabled || isLoading}
        className={cn("flex font-normal text-xs", className)}
        values={templateValues(templates)}
        searchLabel={
          isLoading
            ? t("templateSelector.loadingTemplates")
            : t("templateSelector.placeholder")
        }
        value={value}
        customSearch={(search) =>
          templateValues(
            templates.filter((template) =>
              checkTemplateSearch(template, search),
            ),
          )
        }
        onItemSelect={onItemSelect}
      />
    );
  },
);

TemplateSelector.displayName = "TemplateSelector";
