import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { LayoutGrid } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  displayKeys,
  DisplaySchema,
  displayStyleDefinition,
} from "./display.definition";

export const displayStyle = {
  ...displayStyleDefinition,

  icon: ({ className }) => <LayoutGrid className={className} />,

  defaultValue: "block",
  renderToCSS: (value: any) => {
    if (!value) return null;

    return `display: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={displayKeys.map((display) => ({
          value: display,
          label: t(`pageBuilder.styles.display.${display}`),
        }))}
        value={value}
        onItemSelect={(val) => onChange(val as z.infer<typeof DisplaySchema>)}
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof DisplaySchema>;
