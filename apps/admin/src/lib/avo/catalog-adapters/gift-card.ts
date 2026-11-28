import { setGiftCardsStatusSchema } from "@hacado/api-sdk/admin/schemas/gift-cards";
import { getLoggerFactory } from "@hacado/logger";
import type { IPaymentLinkProvider } from "@hacado/types/apps";
import {
  giftCardSchema,
  inPersonPaymentMethod,
  type InPersonPaymentMethod,
  type PaymentLinkPayment,
  type PaymentUpdateModel,
} from "@hacado/types/booking";
import type { IServicesContainer } from "@hacado/types/services";
import { randomBytes } from "crypto";
import * as z from "zod";

import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";

import { asString, parseCreate } from "./shared";
import type { CatalogEntityAdapter } from "./types";

const loggerFactory = getLoggerFactory(
  "AdminAPI/avo/catalog-adapters/gift-card",
);

const giftCardIssueBodySchema = giftCardSchema
  .omit({ paymentId: true })
  .extend({
    code: giftCardSchema.shape.code.optional(),
    paymentMethod: z.enum(["cash", "in-person-card", "payment-link"]),
    paymentLinkAppId: z.string().optional(),
    channel: z.enum(["email", "sms", "copy"]).optional(),
    to: z.string().optional(),
  });

function generateGiftCardCode() {
  return (
    Math.random().toString(36).substring(2, 5).toUpperCase() +
    "-" +
    Math.random().toString(36).substring(2, 5).toUpperCase() +
    "-" +
    Math.random().toString(36).substring(2, 5).toUpperCase()
  );
}

async function resolveUniqueGiftCardCode(
  services: IServicesContainer,
  preferred?: string,
): Promise<string> {
  if (preferred?.trim()) {
    const unique = await services.giftCardsService.checkGiftCardCodeUnique(
      preferred.trim(),
    );

    if (!unique) {
      throw new Error("Gift card code already exists");
    }

    return preferred.trim();
  }

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = generateGiftCardCode();
    const unique =
      await services.giftCardsService.checkGiftCardCodeUnique(code);

    if (unique) return code;
  }

  throw new Error("Could not generate a unique gift card code");
}

export const giftCardCatalogAdapter: CatalogEntityAdapter = {
  entityType: "giftCard",
  async apply(ctx, action, payload) {
    const { services, actor } = ctx;
    const body = { ...payload };
    const giftCardsFeature = await requireSubscriptionFeature(
      "giftCards",
      loggerFactory("apply"),
    );

    if (!giftCardsFeature.ok) {
      throw new Error("Gift cards feature is not available on this plan");
    }

    if (action === "issue" || action === "create") {
      const data = parseCreate(
        body,
        giftCardIssueBodySchema,
        "Invalid gift card data",
      );

      const code = await resolveUniqueGiftCardCode(services, data.code);
      const paymentMethod = data.paymentMethod;

      let paymentId: string;

      if (paymentMethod === "payment-link") {
        const paymentLinkAppId =
          asString(data.paymentLinkAppId) ||
          (await services.configurationService.getConfiguration("defaultApps"))
            ?.paymentAppId;

        if (!paymentLinkAppId) {
          throw new Error("paymentLinkAppId is required for payment-link");
        }

        const paymentLinkApps =
          await services.connectedAppsService.getAppsByScope("payment-link");

        const paymentLinkApp = paymentLinkApps.find(
          (app) => app._id === paymentLinkAppId,
        );

        if (!paymentLinkApp) {
          throw new Error("Payment link app not found");
        }

        const { app, service } =
          await services.connectedAppsService.getAppService<IPaymentLinkProvider>(
            paymentLinkApp._id,
          );

        if (typeof service.createPaymentLink !== "function") {
          throw new Error("App does not support payment links");
        }

        const channel = data.channel;
        const to = asString(data.to);
        const needsSend =
          (channel === "email" || channel === "sms") && Boolean(to);

        if (needsSend && typeof service.sendPaymentLink !== "function") {
          throw new Error("App does not support sending payment links");
        }

        const publicId = randomBytes(16).toString("hex");
        const paymentUpdateModel: PaymentUpdateModel = {
          amount: data.amount,
          status: "pending",
          method: "payment-link",
          paidAt: undefined,
          createdAt: new Date(),
          customerId: data.customerId,
          description: "descriptions.giftCard",
          type: "payment",
          appId: paymentLinkApp._id,
          appName: paymentLinkApp.name,
          publicId,
        };

        let payment = await services.paymentsService.createPayment(
          paymentUpdateModel,
          actor,
        );

        try {
          await service.createPaymentLink(app, {
            amount: payment.amount,
            customerId: payment.customerId,
            description: payment.description,
            type: payment.type,
            paymentId: payment._id,
          });
        } catch (error) {
          await services.paymentsService.deletePayment(payment._id, actor);
          throw error;
        }

        if (needsSend && to) {
          await service.sendPaymentLink!(app, payment, {
            channel: channel as "email" | "sms",
            to,
          });

          payment = await services.paymentsService.updatePayment(
            payment._id,
            channel === "email"
              ? ({ sentToEmail: to } as Partial<PaymentLinkPayment>)
              : ({ sentToPhone: to } as Partial<PaymentLinkPayment>),
            actor,
          );
        }

        paymentId = payment._id;
      } else {
        if (
          !inPersonPaymentMethod.includes(
            paymentMethod as InPersonPaymentMethod,
          )
        ) {
          throw new Error(`Unsupported paymentMethod: ${paymentMethod}`);
        }

        const payment = await services.paymentsService.createPayment(
          {
            amount: data.amount,
            status: "paid",
            paidAt: new Date(),
            customerId: data.customerId,
            description: "giftCard",
            type: "payment",
            method: paymentMethod as InPersonPaymentMethod,
          },
          actor,
        );

        paymentId = payment._id;
      }

      const created = await services.giftCardsService.createGiftCard(
        {
          code,
          amount: data.amount,
          expiresAt: data.expiresAt,
          customerId: data.customerId,
          paymentId,
        },
        actor,
      );

      return {
        id: created._id,
        editHref: `/dashboard/catalog/gift-cards/${created._id}`,
      };
    }

    if (action === "setStatus") {
      const parsed = setGiftCardsStatusSchema.safeParse(body);
      if (!parsed.success) throw new Error("Invalid gift card status payload");

      await services.giftCardsService.setGiftCardsStatus(
        parsed.data.ids,
        parsed.data.status,
        actor,
      );

      return { editHref: "/dashboard/catalog/gift-cards" };
    }

    throw new Error(`Unsupported gift card action: ${action}`);
  },
};
