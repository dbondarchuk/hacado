import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Type } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  textTransformKeys,
  TextTransformSchema,
  textTransformStyleDefinition,
} from "./text-transform.definition";

export const textTransformStyle = {
  ...textTransformStyleDefinition,

  icon: ({ className }) => <Type className={className} />,

  defaultValue: "none",
  renderToCSS: (value) => {
    if (!value) return null;

    return `text-transform: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={textTransformKeys.map((transform) => ({
          value: transform,
          label: t(`pageBuilder.styles.textTransform.${transform}`),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof TextTransformSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof TextTransformSchema>;
