import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Grid2x2 } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  gridAutoFlowKeys,
  GridAutoFlowSchema,
  gridAutoFlowStyleDefinition,
} from "./grid-auto-flow.definition";

const gridAutoFlowKeyMap = {
  row: "row",
  column: "column",
  dense: "dense",
  "row dense": "row_dense",
  "column dense": "column_dense",
} as const;

export const gridAutoFlowStyle = {
  ...gridAutoFlowStyleDefinition,

  icon: ({ className }) => <Grid2x2 className={className} />,
  defaultValue: "row",
  renderToCSS: (value) => {
    if (!value || value === "row") return null;

    return `grid-auto-flow: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");

    return (
      <Combobox
        values={gridAutoFlowKeys.map((flow) => ({
          value: flow,
          label: t(
            `pageBuilder.styles.gridAutoFlow.${gridAutoFlowKeyMap[flow]}`,
          ),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof GridAutoFlowSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof GridAutoFlowSchema>;
