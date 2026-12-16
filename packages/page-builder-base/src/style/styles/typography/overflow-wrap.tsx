import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { WrapText } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  overflowWrapKeys,
  OverflowWrapSchema,
  overflowWrapStyleDefinition,
} from "./overflow-wrap.definition";

const overflowWrapKeyMap = {
  normal: "normal",
  "break-word": "break_word",
  anywhere: "anywhere",
} as const;

export const overflowWrapStyle = {
  ...overflowWrapStyleDefinition,

  icon: ({ className }) => <WrapText className={className} />,

  defaultValue: "normal",
  renderToCSS: (value) => {
    if (!value || value === "normal") return null;

    return `overflow-wrap: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={overflowWrapKeys.map((overflowWrap) => ({
          value: overflowWrap,
          label: t(
            `pageBuilder.styles.overflowWrap.${overflowWrapKeyMap[overflowWrap]}`,
          ),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof OverflowWrapSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof OverflowWrapSchema>;
