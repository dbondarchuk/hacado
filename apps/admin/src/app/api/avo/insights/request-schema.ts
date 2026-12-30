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

const materialReference = z.object({
  provider: z.string().min(1).max(200),
  asset: z.string().min(1).max(200),
  resourceId: z.string().min(1).max(200),
});

export const requestSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("saveMaterialSelection"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    assets: z.array(asset).max(20),
    brief: z.string().max(2000).default(""),
    materialReferences: z.array(materialReference).max(20).default([]),
  }),
  z.object({
    operation: z.literal("selectMaterial"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    reference: materialReference,
    brief: z.string().max(2000).default(""),
    assets: z.array(asset).max(20),
  }),
  z.object({
    operation: z.literal("draftDiscount"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    brief: z.string().max(2000).default(""),
  }),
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
    materialReferences: z.array(materialReference).max(20).default([]),
    selectionAssets: z.array(asset).max(20).optional(),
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
    insights: z
      .object({
        seasonal: z
          .object({
            disable: z.boolean().optional(),
            leadDays: z.number().int().min(7).max(60),
            disabledOccasions: z.array(z.string().max(100)).max(100),
            regionalOccasions: z.array(z.string().max(200)).max(100),
          })
          .catchall(z.unknown()),
      })
      .catchall(
        z.object({ disable: z.boolean().optional() }).catchall(z.unknown()),
      ),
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
    materialReferences: z.array(materialReference).max(20).default([]),
  }),
  z.object({
    operation: z.literal("sendEmail"),
    preparationId: z.string().min(1),
    revision: z.string().min(1),
    message: sendEmailCommunicationRequestSchema,
    reviewedBindings: z
      .array(
        z.object({
          provider: z.string().min(1).max(200),
          asset: z.string().min(1).max(200),
          resourceId: z.string().min(1).max(200),
          revision: z.string().regex(/^[a-f0-9]{64}$/),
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
