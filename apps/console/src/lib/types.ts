import { stylingConfigurationSchema } from "@hacado/types/configuration/styling";
import { zCurrency } from "@hacado/types/utils";
import { z } from "zod";

export const prospectBrandStylingSchema = stylingConfigurationSchema.pick({
  colors: true,
  fonts: true,
});

const internalLinkSchema = z
  .url()
  .max(2048)
  .regex(/^https?:\/\//i)
  .or(z.literal(""));

/** Private prospect research, never included in a generated or published site. */
export const prospectInternalLinksSchema = z.object({
  instagramUrl: internalLinkSchema.optional(),
  websiteUrl: internalLinkSchema.optional(),
  bookingUrl: internalLinkSchema.optional(),
});

export type ProspectInternalLinks = z.infer<typeof prospectInternalLinksSchema>;

export const demoPaymentSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("full"), currency: zCurrency }),
  z.object({
    mode: z.literal("percentage"),
    currency: zCurrency,
    amount: z.number().min(0.01).max(100),
  }),
  z.object({
    mode: z.literal("fixed"),
    currency: zCurrency,
    amount: z.number().positive().max(1000000),
  }),
]);

/** Information explicitly supplied by the team; it is the source of truth for AI. */
export const prospectDemoBriefSchema = z.object({
  businessName: z.string().trim().min(1).max(160),
  industryTemplate: z.string().trim().min(1).max(120),
  logoUrl: z.url().optional().or(z.literal("")),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional()
    .or(z.literal("")),
  styling: prospectBrandStylingSchema.optional(),
  email: z.email().optional().or(z.literal("")),
  phone: z.string().trim().max(80).optional(),
  address: z.string().trim().max(500).optional(),
  businessDescription: z.string().trim().max(3000).optional(),
  targetAudience: z.string().trim().max(1000).optional(),
  specialties: z.string().trim().max(1500).optional(),
  locationDetails: z.string().trim().max(1000).optional(),
  brandPersonality: z.string().trim().max(1000).optional(),
  testimonials: z.string().trim().max(4000).optional(),
  demoPayment: demoPaymentSchema
    .optional()
    .describe(
      "Optional simulated payment for priced services. Amounts are in major currency units; percentage deposits are capped at 100. No real payment is taken.",
    ),
  services: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        group: z
          .string()
          .trim()
          .max(120)
          .optional()
          .describe(
            "Optional booking category. Services with the same group, ignoring case and surrounding whitespace, appear together; ungrouped services remain at the top level.",
          ),
        description: z.string().trim().max(1000).optional(),
        durationMinutes: z.number().int().min(1).max(1440).optional(),
        price: z.number().min(0).optional(),
      }),
    )
    .min(1)
    .max(50),
  instructions: z.string().trim().max(10000).optional(),
});

export { prospectDemoSlugSchema } from "./prospect-slug";

export type ProspectDemoBrief = z.infer<typeof prospectDemoBriefSchema>;

/** Page-builder documents are deliberately independent of organization pages. */
export type ProspectDemoSite = {
  home: unknown;
  booking: unknown;
  brief: ProspectDemoBrief;
};

export type ProspectDemo = {
  _id: string;
  slug: string;
  brief: ProspectDemoBrief;
  internalLinks?: ProspectInternalLinks;
  draft?: ProspectDemoSite;
  published?: ProspectDemoSite;
  active: boolean;
  deleting?: boolean;
  generationJobId?: string;
  /** New or removed generation images since the last successful generation. */
  pendingImageChanges?: boolean;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export type ProspectDemoJob = {
  _id: string;
  demoId: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  instruction?: string;
  error?: string;
  qualityNotes?: string[];
  createdAt: Date;
  updatedAt: Date;
};
