import * as z from "zod";
export const pointerEventsKeys = ["auto", "none"] as const;
export const PointerEventsSchema = z.enum(pointerEventsKeys);
export const pointerEventsStyleDefinition = {
  name: "pointerEvents",
  label: "builder.pageBuilder.styles.properties.pointerEvents",
  description: "CSS pointer-events",
  category: "effects",
  schema: PointerEventsSchema,
} as const;
