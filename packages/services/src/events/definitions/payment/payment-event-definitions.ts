import type { BaseAllKeys } from "@hacado/i18n/keys";

import type {
  EventDefinition,
  PaymentCreatedPayload,
  PaymentDeletedPayload,
  PaymentRefundedPayload,
  PaymentUpdatedPayload,
} from "@hacado/types/events";
import {
  PAYMENT_CREATED_EVENT_TYPE,
  PAYMENT_DELETED_EVENT_TYPE,
  PAYMENT_INTENT_PAID_EVENT_TYPE,
  PAYMENT_REFUNDED_EVENT_TYPE,
  PAYMENT_UPDATED_EVENT_TYPE,
} from "@hacado/types/events";

import { dashboardUrls } from "../links";

const PAYMENT_LINK_NOISE_KEYS = new Set([
  "intentId",
  "fees",
  "processorAppId",
  "processorAppName",
  "externalId",
  "amount",
  "tipAmount",
  "paidAt",
  "data",
]);

export const PAYMENT_EVENT_DEFINITIONS: Record<string, EventDefinition> = {
  [PAYMENT_CREATED_EVENT_TYPE]: {
    type: PAYMENT_CREATED_EVENT_TYPE,
    recordActivity: (envelope) => {
      const { payment } = envelope.payload as PaymentCreatedPayload;

      if (payment.method === "payment-link") {
        return {
          eventId: envelope.id,
          eventType: envelope.type,
          title: {
            key: "admin.platformEvents.payment.linkCreated.title" satisfies BaseAllKeys,
          },
          description: {
            key: "admin.platformEvents.payment.linkCreated.description" satisfies BaseAllKeys,
            args: { amount: payment.amount },
          },
          source: envelope.source,
          noExpiry: true,
          link: dashboardUrls.payment(payment),
        };
      }

      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "admin.platformEvents.payment.created.title" satisfies BaseAllKeys,
        },
        description: {
          key: "admin.platformEvents.payment.created.description" satisfies BaseAllKeys,
          args: {
            amount: payment.amount,
            type: payment.type,
          },
        },
        source: envelope.source,
        noExpiry: true,
        link: dashboardUrls.payment(payment),
      };
    },
    dashboardNotification: false,
    emailNotifications: false,
    smsNotifications: false,
  },
  [PAYMENT_UPDATED_EVENT_TYPE]: {
    type: PAYMENT_UPDATED_EVENT_TYPE,
    recordActivity: (envelope) => {
      const { payment, update } = envelope.payload as PaymentUpdatedPayload;
      const isPaymentLink = payment.method === "payment-link";

      if (isPaymentLink) {
        if (update.status === "paid") {
          return {
            eventId: envelope.id,
            eventType: envelope.type,
            title: {
              key: "admin.platformEvents.payment.linkPaid.title" satisfies BaseAllKeys,
            },
            description: {
              key: "admin.platformEvents.payment.linkPaid.description" satisfies BaseAllKeys,
              args: { amount: payment.amount },
            },
            source: envelope.source,
            noExpiry: true,
            link: dashboardUrls.payment(payment),
          };
        }

        if (update.status === "cancelled") {
          return {
            eventId: envelope.id,
            eventType: envelope.type,
            title: {
              key: "admin.platformEvents.payment.linkCancelled.title" satisfies BaseAllKeys,
            },
            description: {
              key: "admin.platformEvents.payment.linkCancelled.description" satisfies BaseAllKeys,
              args: { amount: payment.amount },
            },
            source: envelope.source,
            noExpiry: true,
            link: dashboardUrls.payment(payment),
          };
        }

        if (
          ("sentToEmail" in update && update.sentToEmail) ||
          ("sentToPhone" in update && update.sentToPhone)
        ) {
          return {
            eventId: envelope.id,
            eventType: envelope.type,
            title: {
              key: "admin.platformEvents.payment.linkSent.title" satisfies BaseAllKeys,
            },
            description: {
              key: "admin.platformEvents.payment.linkSent.description" satisfies BaseAllKeys,
              args: { amount: payment.amount },
            },
            source: envelope.source,
            noExpiry: true,
            link: dashboardUrls.payment(payment),
          };
        }

        const updateKeys = Object.keys(update);
        if (
          updateKeys.length > 0 &&
          updateKeys.every((key) => PAYMENT_LINK_NOISE_KEYS.has(key))
        ) {
          return false;
        }
      }

      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "admin.platformEvents.payment.updated.title" satisfies BaseAllKeys,
        },
        description: {
          key: "admin.platformEvents.payment.updated.description" satisfies BaseAllKeys,
          args: {
            amount: payment.amount,
            status: payment.status,
          },
        },
        source: envelope.source,
        noExpiry: true,
        link: dashboardUrls.payment(payment),
      };
    },
    dashboardNotification: false,
    emailNotifications: false,
    smsNotifications: false,
  },
  [PAYMENT_DELETED_EVENT_TYPE]: {
    type: PAYMENT_DELETED_EVENT_TYPE,
    recordActivity: (envelope) => {
      const { payment } = envelope.payload as PaymentDeletedPayload;
      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "admin.platformEvents.payment.deleted.title" satisfies BaseAllKeys,
        },
        description: {
          key: "admin.platformEvents.payment.deleted.description" satisfies BaseAllKeys,
          args: { amount: payment.amount },
        },
        source: envelope.source,
        noExpiry: true,
        link: dashboardUrls.payment(payment),
      };
    },
    dashboardNotification: false,
    emailNotifications: false,
    smsNotifications: false,
  },
  [PAYMENT_REFUNDED_EVENT_TYPE]: {
    type: PAYMENT_REFUNDED_EVENT_TYPE,
    recordActivity: (envelope) => {
      const { payment, amount } = envelope.payload as PaymentRefundedPayload;
      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "admin.platformEvents.payment.refunded.title" satisfies BaseAllKeys,
        },
        description: {
          key: "admin.platformEvents.payment.refunded.description" satisfies BaseAllKeys,
          args: { refundAmount: amount, amount: payment.amount },
        },
        source: envelope.source,
        noExpiry: true,
        link: dashboardUrls.payment(payment),
      };
    },
    dashboardNotification: async (envelope) => {
      const { payment, amount } = envelope.payload as PaymentRefundedPayload;
      return {
        type: "payment-refunded",
        toast: {
          type: "info" as const,
          title: {
            key: "admin.platformEvents.payment.refunded.title" satisfies BaseAllKeys,
          },
          message: {
            key: "admin.platformEvents.payment.refunded.description" satisfies BaseAllKeys,
            args: { refundAmount: amount, amount: payment.amount },
          },
          action: {
            label: {
              key: "admin.platformEvents.payment.refunded.title" satisfies BaseAllKeys,
            },
            href: dashboardUrls.payment(payment),
          },
        },
        audience: {
          requiredPermissions: [
            { resource: "billing" as const, action: "read" as const },
          ],
        },
      };
    },
    pushNotification: async (envelope) => {
      const { payment, amount } = envelope.payload as PaymentRefundedPayload;
      return {
        title: {
          key: "admin.platformEvents.payment.refunded.title" satisfies BaseAllKeys,
        },
        body: {
          key: "admin.platformEvents.payment.refunded.description" satisfies BaseAllKeys,
          args: { refundAmount: amount, amount: payment.amount },
        },
        url: dashboardUrls.payment(payment),
        tag: PAYMENT_REFUNDED_EVENT_TYPE,
        audience: {
          requiredPermissions: [
            { resource: "billing" as const, action: "read" as const },
          ],
        },
      };
    },
    emailNotifications: false,
    smsNotifications: false,
  },
  [PAYMENT_INTENT_PAID_EVENT_TYPE]: {
    type: PAYMENT_INTENT_PAID_EVENT_TYPE,
    recordActivity: false,
    dashboardNotification: false,
    emailNotifications: false,
    smsNotifications: false,
  },
};
