import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Pin } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  positionKeys,
  PositionSchema,
  positionStyleDefinition,
} from "./position.definition";

export const positionStyle = {
  ...positionStyleDefinition,

  icon: ({ className }) => <Pin className={className} />,

  defaultValue: "static",
  renderToCSS: (value) => {
    if (!value) return null;

    return `position: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={positionKeys.map((position) => ({
          value: position,
          label: t(`pageBuilder.styles.position.${position}`),
        }))}
        value={value}
        onItemSelect={(val) => onChange(val as z.infer<typeof PositionSchema>)}
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof PositionSchema>;
