import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { TextSelect } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  userSelectKeys,
  UserSelectSchema,
  userSelectStyleDefinition,
} from "./user-select.definition";

export const userSelectStyle = {
  ...userSelectStyleDefinition,

  icon: ({ className }) => <TextSelect className={className} />,

  defaultValue: "auto",
  renderToCSS: (value) => {
    if (!value || value === "auto") return null;

    return `user-select: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={userSelectKeys.map((userSelect) => ({
          value: userSelect,
          label: t(`pageBuilder.styles.userSelect.${userSelect}`),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof UserSelectSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof UserSelectSchema>;
