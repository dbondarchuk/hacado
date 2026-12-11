import { Move } from "lucide-react";
import { FourSideValuesInput } from "../../../style-inputs/four-side-values-input";
import { StyleDefinition } from "../../types";
import { renderFourSideValuesCss } from "../../utils";
import { zFourSideValues } from "../../zod";

const InsetSchema = zFourSideValues;

export const insetStyle = {
  name: "inset",
  label: "builder.pageBuilder.styles.properties.inset",
  description: "CSS inset (top/right/bottom/left shorthand)",
  category: "layout",
  schema: InsetSchema,
  icon: ({ className }) => <Move className={className} />,
  defaultValue: {
    top: { value: 0, unit: "px" },
    right: { value: 0, unit: "px" },
    bottom: { value: 0, unit: "px" },
    left: { value: 0, unit: "px" },
  },
  renderToCSS: (value) => {
    if (!value) return null;

    return renderFourSideValuesCss(value);
  },
  inlineFieldExpressions: true,
  component: ({ value, onChange, expressions }) => (
    <FourSideValuesInput
      defaultValue={value}
      onChange={onChange}
      expressions={expressions}
      noMax
      noMin
      allowNegative
    />
  ),
} as const satisfies StyleDefinition<typeof InsetSchema>;
