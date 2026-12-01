import { syncedPaymentStatus } from "@hacado/types/booking";
import { sortSchema } from "@hacado/types/database";
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsInteger,
  parseAsIsoDateTime,
  parseAsJson,
  parseAsStringEnum,
} from "nuqs";

export const syncedPaymentsInboxSearchParams = {
  showAll: parseAsBoolean.withDefault(false),
  status: parseAsArrayOf(
    parseAsStringEnum(syncedPaymentStatus.flat()),
  ).withDefault([]),
  start: parseAsIsoDateTime,
  end: parseAsIsoDateTime,
  sort: parseAsJson(sortSchema.parse).withDefault([
    {
      id: "transactionTime",
      desc: true,
    },
  ]),
  page: parseAsInteger.withDefault(1),
};

export const syncedPaymentSortOptions = [
  {
    id: "transactionTime",
    title: "syncedPayments.fields.transactionTime",
    type: "date" as const,
    namespace: "admin",
  },
  {
    id: "amount",
    title: "syncedPayments.fields.amount",
    type: "number" as const,
    namespace: "admin",
  },
];

export const syncedPaymentSortPresets = [
  {
    id: "transactionTime-desc",
    sort: [{ id: "transactionTime", desc: true }],
  },
  {
    id: "transactionTime-asc",
    sort: [{ id: "transactionTime", desc: false }],
  },
  {
    id: "amount-desc",
    sort: [{ id: "amount", desc: true }],
  },
  {
    id: "amount-asc",
    sort: [{ id: "amount", desc: false }],
  },
] as const;

export type SyncedPaymentSortPresetId =
  (typeof syncedPaymentSortPresets)[number]["id"];

export function getSyncedPaymentSortPresetId(
  sort: { id: string; desc?: boolean }[] | null | undefined,
): SyncedPaymentSortPresetId {
  const first = sort?.[0];

  if (!first) {
    return "transactionTime-desc";
  }

  if (first.id === "amount") {
    return first.desc ? "amount-desc" : "amount-asc";
  }

  return first.desc === false ? "transactionTime-asc" : "transactionTime-desc";
}
