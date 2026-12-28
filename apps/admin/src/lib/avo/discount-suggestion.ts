import { discountSchema } from "@hacado/types/booking";
import { DateTime } from "luxon";
import { z } from "zod";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullish();

const proposalSchema = z.object({
  name: z.string().min(2).max(200).nullish(),
  type: z.enum(["percentage", "amount"]).nullish(),
  value: z.number().int().positive().nullish(),
  code: z.string().trim().min(3).max(256).nullish(),
  startDate: date,
  endDate: date,
  noExpiry: z.boolean().nullish(),
  maxUsage: z.number().int().positive().nullish(),
  maxUsagePerCustomer: z.number().int().positive().nullish(),
  unlimitedPerCustomer: z.boolean().nullish(),
});

export function parseDiscountSuggestion(text: string) {
  const raw = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  return proposalSchema.parse(JSON.parse(raw));
}

export function buildDiscountSuggestion(
  proposal: z.infer<typeof proposalSchema>,
  code: string,
  now: DateTime,
) {
  const parseDate = (value: string, endOfDay: boolean) => {
    const parsed = DateTime.fromISO(value, { zone: now.zoneName ?? "UTC" });
    if (!parsed.isValid) throw new Error("Invalid discount date");

    return (endOfDay ? parsed.endOf("day") : parsed.startOf("day")).toJSDate();
  };

  return discountSchema.parse({
    name: proposal.name ?? `Avo offer ${code}`,
    type: proposal.type ?? "percentage",
    value: proposal.value ?? 10,
    codes: [code],
    enabled: true,
    startDate: proposal.startDate
      ? parseDate(proposal.startDate, false)
      : undefined,
    endDate: proposal.endDate
      ? parseDate(proposal.endDate, true)
      : proposal.noExpiry
        ? undefined
        : now.plus({ days: 30 }).endOf("day").toJSDate(),
    maxUsage: proposal.maxUsage ?? undefined,
    maxUsagePerCustomer:
      proposal.maxUsagePerCustomer ??
      (proposal.unlimitedPerCustomer ? undefined : 1),
  });
}
