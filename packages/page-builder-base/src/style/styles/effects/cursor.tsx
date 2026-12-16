import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { MousePointer } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  cursorKeys,
  CursorSchema,
  cursorStyleDefinition,
} from "./cursor.definition";

export const cursorStyle = {
  ...cursorStyleDefinition,

  icon: ({ className }) => <MousePointer className={className} />,

  defaultValue: "auto",
  renderToCSS: (value) => {
    if (!value) return null;

    return `cursor: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={cursorKeys.map((cursor) => ({
          value: cursor,
          label: t(`pageBuilder.styles.cursor.${cursor}`),
        }))}
        value={value}
        onItemSelect={(val) => onChange(val as z.infer<typeof CursorSchema>)}
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof CursorSchema>;
