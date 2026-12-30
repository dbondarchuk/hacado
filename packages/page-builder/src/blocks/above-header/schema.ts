import { ALL_STYLES_SCHEMA } from "@hacado/page-builder-base/style/definitions";
import * as z from "zod";

export const AboveHeaderPropsSchema = z.object({
  style: ALL_STYLES_SCHEMA,
  props: z.object({
    position: z.enum(["static", "sticky"]),
    content: z.object({ children: z.array(z.any()).max(1) }),
  }),
});

export type AboveHeaderProps = z.infer<typeof AboveHeaderPropsSchema>;
