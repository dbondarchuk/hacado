import { TextCursor } from "lucide-react";
import { RawNumberInputWithUnit } from "../../../style-inputs/base/raw-number-input-with-units";
import { StyleDefinition } from "../../types";
import { renderRawNumberWithUnitCss } from "../../utils";
import {
  WordSpacingSchema,
  wordSpacingStyleDefinition,
} from "./word-spacing.definition";

export const wordSpacingStyle = {
  ...wordSpacingStyleDefinition,

  icon: ({ className }) => <TextCursor className={className} />,

  defaultValue: { value: 0.3, unit: "rem" },
  renderToCSS: (value) => {
    if (!value) return null;

    return `word-spacing: ${renderRawNumberWithUnitCss(value)};`;
  },
  component: ({ value, onChange }) => (
    <RawNumberInputWithUnit
      icon={<TextCursor className="size-4" />}
      defaultValue={value}
      onChange={onChange}
    />
  ),
} as const satisfies StyleDefinition<typeof WordSpacingSchema>;
