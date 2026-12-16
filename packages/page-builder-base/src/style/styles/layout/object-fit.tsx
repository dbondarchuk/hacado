import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Image as ImageIcon } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  objectFitKeys,
  ObjectFitSchema,
  objectFitStyleDefinition,
} from "./object-fit.definition";

export const objectFitStyle = {
  ...objectFitStyleDefinition,

  icon: ({ className }: { className?: string }) => (
    <ImageIcon className={className} />
  ),

  defaultValue: "cover",
  renderToCSS: (value: z.infer<typeof ObjectFitSchema> | null | undefined) => {
    if (!value) return null;

    return `object-fit: ${value};`;
  },
  component: ({
    value,
    onChange,
  }: {
    value: z.infer<typeof ObjectFitSchema>;
    onChange: (value: z.infer<typeof ObjectFitSchema>) => void;
  }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={objectFitKeys.map((fit) => ({
          value: fit,
          label: t(`pageBuilder.styles.objectFit.${fit}`),
        }))}
        value={value}
        onItemSelect={(val) => onChange(val as z.infer<typeof ObjectFitSchema>)}
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof ObjectFitSchema>;
