import * as z from "zod";
export const OrderSchema = z.coerce.number<number>().int();
export const orderStyleDefinition = {
  name: "order",
  label: "builder.pageBuilder.styles.properties.order",
  description: "CSS order for flex/grid item",
  category: "layout",
  schema: OrderSchema,
} as const;
