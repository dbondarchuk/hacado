import * as z from "zod";
export const GridLineSchema = z.union([
  z.literal("auto"),
  z.coerce.number<number>().int(),
]);
