import * as z from "zod";

/** Public status updates cannot change app configuration, credentials or ownership. */
export const appStatusUpdateSchema = z.strictObject({
  status: z.enum(["pending", "connected", "failed"]),
  statusText: z.union([
    z.string(),
    z.strictObject({
      key: z.string(),
      args: z.record(z.string(), z.unknown()).optional(),
    }),
  ]),
});
