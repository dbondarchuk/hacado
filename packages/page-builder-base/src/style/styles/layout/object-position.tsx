import { RawDoubleNumberInput } from "@hacado/builder/inputs";
import { useI18n } from "@hacado/i18n/client";
import { Move } from "lucide-react";
import * as z from "zod";
import { FieldExpressionSlot } from "../../../style-inputs/field-expression-slot";
import { FieldExpressionsControl, StyleDefinition } from "../../types";
import {
  ObjectPositionSchema,
  objectPositionStyleDefinition,
} from "./object-position.definition";

export const objectPositionStyle = {
  ...objectPositionStyleDefinition,

  icon: ({ className }: { className?: string }) => (
    <Move className={className} />
  ),

  defaultValue: { x: 50, y: 50 },
  renderToCSS: (
    value: z.infer<typeof ObjectPositionSchema> | null | undefined,
  ) => {
    if (!value) return null;

    return `object-position: ${value.x}% ${value.y}%;`;
  },
  inlineFieldExpressions: true,
  component: ({
    value,
    onChange,
    expressions,
  }: {
    value: z.infer<typeof ObjectPositionSchema>;
    onChange: (value: z.infer<typeof ObjectPositionSchema>) => void;
    expressions?: FieldExpressionsControl;
  }) => {
    const t = useI18n("builder");
    return (
      <RawDoubleNumberInput
        wrapField={(field, input) => (
          <FieldExpressionSlot
            path={field === 1 ? "x" : "y"}
            control={expressions}
          >
            {input}
          </FieldExpressionSlot>
        )}
        prefix1="X:"
        prefix2="Y:"
        defaultValue1={value.x ?? null}
        defaultValue2={value.y ?? null}
        onChange1={(x) => onChange({ ...value, x })}
        onChange2={(y) => onChange({ ...value, y })}
        unit="%"
        nullable
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof ObjectPositionSchema>;
