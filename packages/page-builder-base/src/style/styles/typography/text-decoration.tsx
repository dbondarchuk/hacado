import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Underline } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  textDecorationKeys,
  TextDecorationSchema,
  textDecorationStyleDefinition,
} from "./text-decoration.definition";

export const textDecorationStyle = {
  ...textDecorationStyleDefinition,

  icon: ({ className }) => <Underline className={className} />,

  defaultValue: "none",
  renderToCSS: (value) => {
    if (!value) return null;

    return `text-decoration: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={textDecorationKeys.map((decoration) => ({
          value: decoration,
          label: t(`pageBuilder.styles.textDecoration.${decoration}`),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof TextDecorationSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof TextDecorationSchema>;
