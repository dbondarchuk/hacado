import { BaseReaderBlockProps } from "@hacado/builder/reader";
import { ALL_STYLES_SCHEMA as zStyles } from "@hacado/page-builder-base/style/definitions";
import * as z from "zod";

export const ModifyAppointmentFormPropsSchema = z.object({
  style: zStyles.describe(
    "Optional responsive styles. Keys must be from this block's supportedStyles; use getStyleSchema for value shapes.",
  ),
  props: z.object({}).describe("Block configuration props"),
});

export type ModifyAppointmentFormProps = z.infer<
  typeof ModifyAppointmentFormPropsSchema
>;

export type ModifyAppointmentFormReaderProps = BaseReaderBlockProps<any> &
  ModifyAppointmentFormProps;

export const ModifyAppointmentFormPropsDefaults = {
  style: {
    display: [
      {
        value: "grid",
      },
    ],
    gridTemplateColumns: [
      {
        value: "1fr",
      },
      {
        value: "repeat(2, 1fr)",
        breakpoint: ["md"],
      },
      {
        value: "repeat(3, 1fr)",
        breakpoint: ["lg"],
      },
    ],
    alignItems: [
      {
        value: "stretch",
      },
    ],
    justifyContent: [
      {
        value: "center",
      },
    ],
    gap: [
      {
        value: {
          value: 2.5,
          unit: "rem",
        },
      },
    ],
  },
  props: {},
} as const satisfies ModifyAppointmentFormProps;
