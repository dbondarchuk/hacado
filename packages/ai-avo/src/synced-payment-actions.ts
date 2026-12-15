import { decodeAiAnswerValue } from "@hacado/types/ai";
import {
  syncedPaymentAssignablePaymentTypes,
  syncedPaymentStandalonePaymentTypes,
  type SyncedPaymentAssignablePaymentType,
  type SyncedPaymentStandalonePaymentType,
} from "@hacado/types/booking";

/** Canonical `paymentAction` values. User wording maps through aliases below. */
export const SYNCED_PAYMENT_ACTIONS = [
  "confirm",
  "confirmAll",
  "reject",
  "assign",
  "reassign",
  "unassign",
  "ignore",
  "record",
  "unrecord",
  "updateAmounts",
  "revertAmounts",
] as const;

export type SyncedPaymentAction = (typeof SYNCED_PAYMENT_ACTIONS)[number];

export const SYNCED_PAYMENT_INBOX_HREF = "/dashboard/financials/inbox";

/**
 * Spoken / UI words → canonical paymentAction.
 * Keys are lowercase with spaces, hyphens, and underscores removed.
 */
const ACTION_ALIASES: Record<string, SyncedPaymentAction> = {
  confirm: "confirm",
  approve: "confirm",
  accept: "confirm",
  confirmall: "confirmAll",
  approveall: "confirmAll",
  approveallmatched: "confirmAll",
  confirmallmatched: "confirmAll",
  reject: "reject",
  decline: "reject",
  assign: "assign",
  reassign: "reassign",
  move: "reassign",
  unassign: "unassign",
  detach: "unassign",
  unlink: "unassign",
  ignore: "ignore",
  dismiss: "ignore",
  skip: "ignore",
  record: "record",
  recordstandalone: "record",
  unrecord: "unrecord",
  removerecord: "unrecord",
  unrecordstandalone: "unrecord",
  updateamounts: "updateAmounts",
  editamounts: "updateAmounts",
  revertamounts: "revertAmounts",
  revert: "revertAmounts",
};

export const SYNCED_PAYMENT_ACTION_NOTES = [
  "Use only these canonical paymentAction values. Map user words through these aliases; do not invent others.",
  "approve / accept → confirm. Identify one payment with syncedPaymentId (inbox id from platform_searchSyncedPayments, field id) or externalId (provider capture id). Either one is enough.",
  "approve all / confirm all / approve all matched → confirmAll. Confirms every status=matched payment. Optional start, end (ISO transaction time), and externalId to limit the batch. Do not send syncedPaymentId.",
  "If several payments match and the user did not name one, call platform_askUser with input kind syncedPayment (name syncedPaymentId). The answer uses __AVO_ANSWER_V1__: JSON; use its value field as syncedPaymentId. Do not ask them to paste an id.",
  "decline → reject.",
  "move → reassign. assign and reassign require appointmentId.",
  "detach / unlink → unassign.",
  "dismiss / skip → ignore.",
  "record standalone → record. Requires customerId and paymentType payment|other.",
  "remove record → unrecord.",
  "edit amounts → updateAmounts. Requires paymentAmount, tip (0 removes the tip), and paymentType deposit|rescheduleFee|cancellationFee|payment|other.",
  "revert → revertAmounts.",
  "List with platform_searchSyncedPayments first. Inbox href is /dashboard/financials/inbox (not Financials Overview).",
  "platform_searchSyncedPayments needs syncedPayment:read and the Financials plan. avo_proposePaymentAction needs syncedPayment:manage and Financials. If either tool is absent, say the inbox is unavailable for this plan or role.",
];

export type NormalizedSyncedPaymentProposal = {
  paymentAction: SyncedPaymentAction;
  syncedPaymentId?: string;
  appointmentId?: string;
  customerId?: string;
  paymentType?: SyncedPaymentAssignablePaymentType;
  paymentAmount?: number;
  tip?: number;
  start?: string;
  end?: string;
  externalId?: string;
};

export type ReadSyncedPaymentProposalResult =
  | { ok: true; value: NormalizedSyncedPaymentProposal }
  | { ok: false; error: string };

function aliasKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

export function normalizeSyncedPaymentAction(
  value: unknown,
): SyncedPaymentAction | null {
  if (typeof value !== "string") return null;

  return ACTION_ALIASES[aliasKey(value)] ?? null;
}

function stringField(payload: Record<string, unknown>, key: string): string {
  const value = payload[key];

  return typeof value === "string" ? value.trim() : "";
}

/** Decode marked selector answers, retaining support for older saved answers. */
function unwrapSelectorValue(value: string): string {
  const answer = decodeAiAnswerValue(value);
  if (answer) return answer.value;

  const marker = " - ";
  const index = value.lastIndexOf(marker);
  if (index <= 0) return value;

  const id = value.slice(index + marker.length).trim();

  return id || value;
}

function numberField(
  payload: Record<string, unknown>,
  key: string,
): number | null {
  const value = payload[key];

  if (typeof value === "number" && Number.isFinite(value)) return value;

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);

    if (Number.isFinite(parsed)) return parsed;
  }

  return null;
}

function isAssignablePaymentType(
  value: string,
): value is SyncedPaymentAssignablePaymentType {
  return (syncedPaymentAssignablePaymentTypes as readonly string[]).includes(
    value,
  );
}

function isStandalonePaymentType(
  value: string,
): value is SyncedPaymentStandalonePaymentType {
  return (syncedPaymentStandalonePaymentTypes as readonly string[]).includes(
    value,
  );
}

function isoField(value: string): string | null {
  if (!value) return "";

  if (Number.isNaN(new Date(value).getTime())) {
    return null;
  }

  return value;
}

export function readSyncedPaymentProposal(
  payload: Record<string, unknown>,
): ReadSyncedPaymentProposalResult {
  const paymentAction = normalizeSyncedPaymentAction(payload.paymentAction);

  if (!paymentAction) {
    return {
      ok: false,
      error: `payload.paymentAction must be one of: ${SYNCED_PAYMENT_ACTIONS.join(", ")}. User words such as approve map to those values; call avo_getProposalSchemas({ kind:"generic", actions:["payment"] }).`,
    };
  }

  const syncedPaymentId = unwrapSelectorValue(
    stringField(payload, "syncedPaymentId"),
  );

  const appointmentId = stringField(payload, "appointmentId");
  const customerId = stringField(payload, "customerId");
  const paymentTypeRaw = stringField(payload, "paymentType");
  const externalId = stringField(payload, "externalId");
  const startRaw = stringField(payload, "start");
  const endRaw = stringField(payload, "end");

  if (paymentAction !== "confirmAll" && !syncedPaymentId && !externalId) {
    return {
      ok: false,
      error:
        "payload.syncedPaymentId or payload.externalId is required unless paymentAction is confirmAll",
    };
  }

  if (
    (paymentAction === "assign" || paymentAction === "reassign") &&
    !appointmentId
  ) {
    return {
      ok: false,
      error: "payload.appointmentId is required for assign and reassign",
    };
  }

  if (paymentAction === "record") {
    if (!customerId) {
      return {
        ok: false,
        error: "payload.customerId is required for record",
      };
    }

    if (!isStandalonePaymentType(paymentTypeRaw)) {
      return {
        ok: false,
        error: "payload.paymentType for record must be payment or other",
      };
    }
  }

  let paymentAmount: number | undefined;
  let tip: number | undefined;
  let paymentType: SyncedPaymentAssignablePaymentType | undefined;

  if (paymentAction === "updateAmounts") {
    const amount = numberField(payload, "paymentAmount");
    const tipValue = numberField(payload, "tip");

    if (amount == null || amount < 0 || tipValue == null || tipValue < 0) {
      return {
        ok: false,
        error:
          "payload.paymentAmount and payload.tip must be numbers >= 0 for updateAmounts",
      };
    }

    if (!isAssignablePaymentType(paymentTypeRaw)) {
      return {
        ok: false,
        error:
          "payload.paymentType for updateAmounts must be deposit, rescheduleFee, cancellationFee, payment, or other",
      };
    }

    paymentAmount = amount;
    tip = tipValue;
    paymentType = paymentTypeRaw;
  } else if (
    paymentAction === "record" &&
    isStandalonePaymentType(paymentTypeRaw)
  ) {
    paymentType = paymentTypeRaw;
  }

  const start = isoField(startRaw);
  const end = isoField(endRaw);

  if (paymentAction === "confirmAll" && (start == null || end == null)) {
    return {
      ok: false,
      error: "payload.start and payload.end must be ISO datetimes when set",
    };
  }

  return {
    ok: true,
    value: {
      paymentAction,
      ...(syncedPaymentId && paymentAction !== "confirmAll"
        ? { syncedPaymentId }
        : {}),
      ...(appointmentId &&
      (paymentAction === "assign" || paymentAction === "reassign")
        ? { appointmentId }
        : {}),
      ...(paymentAction === "record" ? { customerId, paymentType } : {}),
      ...(paymentAction === "updateAmounts"
        ? { paymentAmount, tip, paymentType }
        : {}),
      ...(paymentAction === "confirmAll" && start ? { start } : {}),
      ...(paymentAction === "confirmAll" && end ? { end } : {}),
      ...(externalId ? { externalId } : {}),
    },
  };
}
