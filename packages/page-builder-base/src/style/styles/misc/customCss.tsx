import { Textarea } from "@hacado/ui/textarea";
import { Code } from "lucide-react";
import {
  CustomCSSSchema,
  customCssStyleDefinition,
} from "./customCss.definition";

import { StyleDefinition } from "../../types";

export const customCssStyle = {
  ...customCssStyleDefinition,

  icon: ({ className }) => <Code className={className} />,

  defaultValue: "",
  renderToCSS: (value) => {
    if (value === null || typeof value === "undefined") return null;

    return value;
  },
  component: ({ value, onChange }) => (
    <Textarea
      placeholder="CSS"
      defaultValue={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      autoResize
      className="w-full text-xs"
    />
  ),
} as const satisfies StyleDefinition<typeof CustomCSSSchema>;
