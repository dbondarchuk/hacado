import { stylingConfigurationSchema } from "@hacado/types/configuration/styling";
import {
  postalAddressSchema,
  zBusinessIndustry,
  zCurrency,
} from "@hacado/types/utils";
import { z } from "zod";

export const prospectBrandStylingSchema = stylingConfigurationSchema.pick({
  colors: true,
  fonts: true,
});

const webUrl = z
  .url()
  .max(2048)
  .regex(/^https?:\/\//i)
  .or(z.literal(""));

export const prospectStatusSchema = z.enum([
  "discovered",
  "messaged",
  "replied",
  "follow_up",
  "no_response",
  "declined",
  "converted",
]);

export type ProspectStatus = z.infer<typeof prospectStatusSchema>;
export const prospectStatusLabels: Record<ProspectStatus, string> = {
  discovered: "Discovered",
  messaged: "Messaged",
  replied: "Replied",
  follow_up: "Follow-up needed",
  no_response: "No response",
  declined: "Declined",
  converted: "Converted",
};

export const prospectOutreachSchema = z.object({
  notes: z.string().trim().max(10000).optional(),
  opener_variant: z.string().trim().max(500).optional(),
  message: z.string().trim().max(10000).optional(),
});

export type ProspectOutreach = z.infer<typeof prospectOutreachSchema>;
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

export const prospectServiceSchema = z.object({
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
});

export const prospectServiceInputSchema = prospectServiceSchema
  .extend({ _id: z.string().uuid().optional() })
  .strict();

export type ProspectServiceInput = z.infer<typeof prospectServiceInputSchema>;
export const prospectServiceRecordSchema = prospectServiceSchema
  .extend({ _id: z.string().uuid() })
  .strict();

export type ProspectService = z.infer<typeof prospectServiceRecordSchema>;

export const prospectBusinessSchema = z.object({
  businessName: z.string().trim().min(1).max(160),
  email: z.email().optional().or(z.literal("")),
  phone: z.string().trim().max(80).optional(),
  current_booking_method: z.string().trim().max(500).optional(),
  google_maps_url: webUrl.optional(),
  instagram_url: webUrl.optional(),
  website_url: webUrl.optional(),
  booking_url: webUrl.optional(),
  rating: z.number().min(0).max(5).optional(),
  industry: zBusinessIndustry.optional(),
  logoUrl: z.url().optional().or(z.literal("")),
  address: postalAddressSchema.optional(),
  businessDescription: z.string().trim().max(3000).optional(),
  targetAudience: z.string().trim().max(1000).optional(),
  specialties: z.string().trim().max(1500).optional(),
  locationDetails: z.string().trim().max(1000).optional(),
  brandPersonality: z.string().trim().max(1000).optional(),
  testimonials: z.string().trim().max(4000).optional(),
});

export type ProspectBusiness = Partial<z.infer<typeof prospectBusinessSchema>>;
export const prospectInputSchema = prospectBusinessSchema
  .extend({
    ...prospectOutreachSchema.shape,
    status: prospectStatusSchema.optional(),
  })
  .strict();

export const prospectPatchSchema = prospectInputSchema.partial();
export type ProspectInput = z.infer<typeof prospectInputSchema>;
export type ProspectPatch = z.infer<typeof prospectPatchSchema>;
export const prospectRecordSchema = prospectInputSchema.extend({
  _id: z.string().min(1),
  deleting: z.boolean().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Prospect = z.infer<typeof prospectRecordSchema>;

export const prospectDemoSettingsSchema = z
  .object({
    styling: prospectBrandStylingSchema.optional(),
    demoPayment: demoPaymentSchema
      .optional()
      .describe(
        "Simulated payment for priced services; no real payment is taken.",
      ),
    instructions: z.string().trim().max(10000).optional(),
  })
  .strict();

export type ProspectDemoSettings = z.infer<typeof prospectDemoSettingsSchema>;
/** Public business data captured when a site is generated. */
export const prospectSiteSchema = prospectBusinessSchema
  .omit({
    current_booking_method: true,
    google_maps_url: true,
    instagram_url: true,
    website_url: true,
    booking_url: true,
    rating: true,
  })
  .extend({
    industry: zBusinessIndustry,
    services: z.array(prospectServiceSchema).min(1).max(50),
  });

export type ProspectSite = z.infer<typeof prospectSiteSchema>;

export function prospectSite(
  prospect: ProspectInput,
  services: ProspectService[],
): ProspectSite {
  return prospectSiteSchema.parse({ ...prospect, services });
}

export type DemoGenerationContext = ProspectSite & ProspectDemoSettings;

export function demoContext(
  prospect: ProspectSite,
  settings: ProspectDemoSettings,
): DemoGenerationContext {
  return { ...prospect, ...settings };
}

import { prospectDemoSlugSchema } from "./prospect-slug";
export { prospectDemoSlugSchema };
export const prospectDemoSiteSchema = z.object({
  home: z.unknown(),
  booking: z.unknown(),
  prospect: prospectSiteSchema,
  settings: prospectDemoSettingsSchema,
});

export type ProspectDemoSite = z.infer<typeof prospectDemoSiteSchema>;
export const prospectDemoRecordSchema = z.object({
  _id: z.string().min(1),
  prospectId: z.string().min(1),
  slug: prospectDemoSlugSchema,
  settings: prospectDemoSettingsSchema,
  draft: prospectDemoSiteSchema.optional(),
  published: prospectDemoSiteSchema.optional(),
  active: z.boolean(),
  deleting: z.boolean().optional(),
  generationJobId: z.string().optional(),
  pendingImageChanges: z.boolean().optional(),
  revision: z.number().int().nonnegative(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type ProspectDemo = z.infer<typeof prospectDemoRecordSchema>;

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
