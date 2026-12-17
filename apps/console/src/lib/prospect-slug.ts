import { z } from "zod";

export const reservedProspectSlugs = [
  "console",
  "admin",
  "www",
  "api",
  "auth",
] as const;

export const prospectDemoSlugSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .refine(
    (slug) => !(reservedProspectSlugs as readonly string[]).includes(slug),
    "Reserved hostname",
  );
