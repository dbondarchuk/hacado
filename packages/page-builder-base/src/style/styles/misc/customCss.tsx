import { Textarea } from "@hacado/ui/textarea";
import { Code } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";

const CustomCSSSchema = z.string();

export const customCssStyle = {
  name: "customCss",
  label: "builder.pageBuilder.styles.properties.customCss",
  description: "Raw custom CSS declarations (use sparingly)",
  category: "misc",
  icon: ({ className }) => <Code className={className} />,
  schema: CustomCSSSchema,
  allowExpression: false,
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
