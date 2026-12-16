import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { WrapText } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  whiteSpaceKeys,
  WhiteSpaceSchema,
  whiteSpaceStyleDefinition,
} from "./white-space.definition";

const whiteSpaceKeyMap = {
  normal: "normal",
  nowrap: "nowrap",
  pre: "pre",
  "pre-wrap": "pre_wrap",
  "pre-line": "pre_line",
  "break-spaces": "break_spaces",
} as const;

export const whiteSpaceStyle = {
  ...whiteSpaceStyleDefinition,

  icon: ({ className }) => <WrapText className={className} />,

  defaultValue: "normal",
  renderToCSS: (value) => {
    if (!value || value === "normal") return null;

    return `white-space: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={whiteSpaceKeys.map((whiteSpace) => ({
          value: whiteSpace,
          label: t(
            `pageBuilder.styles.whiteSpace.${whiteSpaceKeyMap[whiteSpace]}`,
          ),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof WhiteSpaceSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof WhiteSpaceSchema>;
