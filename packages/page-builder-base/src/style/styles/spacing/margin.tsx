import { PanelRightOpen } from "lucide-react";
import { FourSideValuesInput } from "../../../style-inputs/four-side-values-input";
import { StyleDefinition } from "../../types";
import { renderFourSideValuesCss } from "../../utils";
import { MarginSchema, marginStyleDefinition } from "./margin.definition";

export const marginStyle = {
  ...marginStyleDefinition,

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
