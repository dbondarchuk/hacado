import { PanelRightOpen } from "lucide-react";
import { FourSideValuesInput } from "../../../style-inputs/four-side-values-input";
import { StyleDefinition } from "../../types";
import { renderFourSideValuesCss } from "../../utils";
import { zFourSideValues } from "../../zod";

const MarginSchema = zFourSideValues;

export const marginStyle = {
  name: "margin",
  label: "builder.pageBuilder.styles.properties.margin",
  description: "CSS margin (top/right/bottom/left)",
  category: "spacing",
  schema: MarginSchema,
  icon: ({ className }) => <PanelRightOpen className={className} />,
  defaultValue: {
    top: "auto",
    right: "auto",
    bottom: "auto",
    left: "auto",
  },
  renderToCSS: (value) => {
    if (!value) return null;

    return renderFourSideValuesCss(value, "margin");
  },
  inlineFieldExpressions: true,
  component: ({ value, onChange, expressions }) => (
    <FourSideValuesInput
      defaultValue={value}
      onChange={onChange}
      expressions={expressions}
      allowNegative
      noMin
      noMax
    />
  ),
} as const satisfies StyleDefinition<typeof MarginSchema>;
