import { PanelLeftClose } from "lucide-react";
import { FourSideValuesInput } from "../../../style-inputs/four-side-values-input";
import { StyleDefinition } from "../../types";
import { renderFourSideValuesCss } from "../../utils";
import { PaddingSchema, paddingStyleDefinition } from "./padding.definition";

const notAllowedGlobalKeywords = ["auto" as const];

export const paddingStyle = {
  ...paddingStyleDefinition,

  icon: ({ className }) => <PanelLeftClose className={className} />,
  defaultValue: {
    top: null,
    right: null,
    bottom: null,
    left: null,
  },
  renderToCSS: (value) => {
    if (!value) return null;

    return renderFourSideValuesCss(value, "padding");
  },
  inlineFieldExpressions: true,
  component: ({ value, onChange, expressions }) => (
    <FourSideValuesInput
      defaultValue={value}
      onChange={onChange}
      expressions={expressions}
      notAllowedGlobalKeywords={notAllowedGlobalKeywords}
      noMax
    />
  ),
} as const satisfies StyleDefinition<typeof PaddingSchema>;
