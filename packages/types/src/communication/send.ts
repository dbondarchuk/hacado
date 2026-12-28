import * as z from "zod";
import { isValidObjectId, zNonEmptyString, zObjectId } from "../utils";
import {
  emailCommunicationChannel,
  textMessageCommunicationChannel,
} from "./communication";

/** Bare ObjectId, or labeled ask-user value like "Jane Doe - 6844…". */
export function resolveCommunicationEntityId(value: unknown): string {
  if (typeof value !== "string") return "";

  const trimmed = value.trim();
  if (!trimmed) return "";

  if (isValidObjectId(trimmed)) return trimmed;

  const labeled = trimmed.match(/[—–-]\s*([a-fA-F0-9]{24})\s*$/u);
  if (labeled?.[1] && isValidObjectId(labeled[1])) return labeled[1];

  const embedded = trimmed.match(/\b([a-fA-F0-9]{24})\b/);
  if (embedded?.[1] && isValidObjectId(embedded[1])) return embedded[1];

  return trimmed;
}

export const baseSendCommunicationRequestSchema = z.object({
  //   templateId: z.string().min(1, "Template ID is required"),
});

export const sendAppointmentCommunicationRequestSchema = z.object({
  appointmentId: zObjectId("communication.appointment.required"),
});

export const sendCustomerCommunicationRequestSchema = z.object({
  customerId: zObjectId("communication.customer.required"),
  ...baseSendCommunicationRequestSchema.shape,
});

export const sendTextMessageCommunicationRequestSchema = z.object({
  channel: z.literal(textMessageCommunicationChannel),
  content: zNonEmptyString("communication.message.required"),
});

export const sendEmailCommunicationRequestSchema = z.object({
  channel: z.literal(emailCommunicationChannel),
  resourceBindings: z
    .array(
      z.object({
        provider: z.string().min(1).max(200),
        asset: z.string().min(1).max(200),
        resourceId: z.string().min(1).max(200),
        revision: z.string().min(1).max(200),
      }),
    )
    .max(20)
    .optional(),
  subject: zNonEmptyString("communication.email.subject.required"),
  content: z.looseObject(
    {
      type: zNonEmptyString("communication.email.content.required"),
      data: z.custom<Required<any>>((d) => d !== undefined),
      id: zNonEmptyString("communication.email.content.required"),
    },
    {
      error: "communication.email.content.required",
    },
  ),
});

export const sendCommunicationRequestSchema = z
  .intersection(
    z.discriminatedUnion("channel", [
      sendTextMessageCommunicationRequestSchema,
      sendEmailCommunicationRequestSchema,
    ]),
    z.union([
      sendAppointmentCommunicationRequestSchema,
      sendCustomerCommunicationRequestSchema,
    ]),
  )
  .superRefine((arg, ctx) => {
    if (!("appointmentId" in arg) && !("customerId" in arg)) {
      ctx.addIssue({
        path: ["customerId", "appointmentId"],
        code: "custom",
        message: "communication.appointmentOrCustomer.required",
      });
    } else if ("appointmentId" in arg && "customerId" in arg) {
      ctx.addIssue({
        path: ["customerId", "appointmentId"],
        code: "custom",
        message: "communication.appointmentOrCustomer.onlyOne",
      });
    }
  });
// type a = z.infer<typeof s>;
// type b = z.infer<typeof sendTextMessageCommunicationRequestSchema>;

// export const sendCommunicationRequestSchema = z
//   .discriminatedUnion("channel", [
//     sendTextMessageCommunicationRequestSchema,
//     sendEmailCommunicationRequestSchema,
//   ])
//   .superRefine((arg, ctx) => {
//     if (!arg.appointmentId && !arg.customerId) {
//       ctx.addIssue({
//         path: ["customerId", "appointmentId"],
//         code: "custom",
//         message: "Either customerId or appointmentId is required",
//       });
//     } else if (arg.appointmentId && arg.customerId) {
//       ctx.addIssue({
//         path: ["customerId", "appointmentId"],
//         code: "custom",
//         message: "Only one of customerId or appointmentId should be present",
//       });
//     }
//   });

export type SendCommunicationRequest = z.infer<
  typeof sendCommunicationRequestSchema
>;

export type EmailCommunicationDraft = Pick<
  Extract<SendCommunicationRequest, { channel: "email" }>,
  "channel" | "subject" | "content"
>;
