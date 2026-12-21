import { isInsightAsset } from "@hacado/types/avo-insights";
import { sendEmailCommunicationRequestSchema } from "@hacado/types/communication";
import { z } from "zod";

const asset = z
  .string()
  .max(200)
  .refine(isInsightAsset)
  .transform((value) => {
    if (!isInsightAsset(value)) throw new Error("Invalid material");

    return value;
  });

export const requestSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("preference"),
    insightId: z.string().min(1),
    action: z.enum(["read", "dismiss", "snooze", "restore"]),
    snoozeDuration: z
      .enum(["tomorrow", "three-days", "next-week"])
      .default("tomorrow"),
  }),
  z.object({
    operation: z.literal("dismissMany"),
    memberId: z.string().optional(),
    entityType: z.string().optional(),
    entityId: z.string().optional(),
    view: z
      .enum(["active", "resolved", "all", "dismissed", "snoozed"])
      .optional(),
    category: z.string().optional(),
  }),
  z.object({
    operation: z.literal("prepare"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    assets: z.array(asset).min(1).max(20),
    brief: z.string().max(2000).default(""),
    rememberSelection: z.boolean().default(true),
    regenerate: z.boolean().default(false),
  }),
  z.object({
    operation: z.literal("execute"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    preparationId: z.string().optional(),
    action: z.enum(["save", "app"]),
    insightActionId: z.string().max(100).optional(),
  }),
  z.object({
    operation: z.literal("settings"),
    enabled: z.boolean(),
    leadDays: z.number().int().min(7).max(60),
    disabledOccasions: z.array(z.string().max(100)).max(100),
    regionalOccasions: z.array(z.string().max(200)).max(100),
  }),
  z.object({
    operation: z.literal("emailDraft"),
    preparationId: z.string().min(1),
  }),
  z.object({
    operation: z.literal("useEmailTemplate"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    templateId: z.string().min(1),
  }),
  z.object({
    operation: z.literal("sendEmail"),
    preparationId: z.string().min(1),
    revision: z.string().min(1),
    message: sendEmailCommunicationRequestSchema,
    reviewedDestinations: z
      .array(
        z.object({
          appId: z.string().min(1),
          asset,
          savedId: z.string().min(1),
          url: z.string().url(),
          variable: z.string().min(1),
          templateArguments: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .max(20),
  }),
  z.object({
    operation: z.literal("resolution"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    resolved: z.boolean(),
  }),
  z.object({ operation: z.literal("refresh") }),
]);
