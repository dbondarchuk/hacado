import type {
  ConnectedAppData,
  IPaymentLinkProvider,
} from "@hacado/types/apps";
import type { InsightCandidate } from "@hacado/types/avo-insights";
import type { Payment } from "@hacado/types/booking";
import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  paymentLinkDraft,
  paymentLinkInsightMaterials,
  resolvePaymentLinkInsightDestination,
  savePaymentLinkInsight,
  supportsPaymentLinkInsight,
} from "./insights";

const app = {
  _id: "link-app",
  name: "payment-links",
  status: "connected",
} as ConnectedAppData;

const insight = {
  facts: {
    appointmentId: { value: "appointment" },
    customerId: { value: "customer" },
    balance: { value: 20 },
  },
} as unknown as InsightCandidate;

const context = {
  insight,
  actor: { actor: "member" as const, actorId: "owner" },
  preparationId: "preparation",
};

function setup() {
  const payments: Payment[] = [];
  let created = 0,
    sent = 0,
    deleted = 0,
    linked = 0;

  const appointment = {
    _id: "appointment",
    status: "confirmed",
    customerId: "customer",
    customer: { name: "Sam" },
    totalPrice: 100,
    payments: [{ method: "cash", status: "paid", type: "payment", amount: 80 }],
  };

  const services = {
    bookingService: { getAppointment: async () => appointment },
    configurationService: {
      getConfiguration: async () => ({ paymentAppId: "processor" }),
    },
    connectedAppsService: { getApp: async () => ({ status: "connected" }) },
    paymentsService: {
      getAppointmentPayments: async () => payments,
      createPayment: async (value: object) => {
        const p = { ...value, _id: "payment-" + ++created } as Payment;
        payments.push(p);
        return p;
      },
      deletePayment: async () => {
        deleted++;
      },
    },
  } as unknown as IServicesContainer;

  const provider: IPaymentLinkProvider = {
    createPaymentLink: async (_app, request) => {
      linked++;
      return {
        id: request.paymentId,
        url: "https://example.com/payment",
        hostedOn: "hacado",
      };
    },
    sendPaymentLink: async () => {
      sent++;
    },
  };

  return {
    services,
    provider,
    appointment,
    payments,
    counts: () => ({ created, sent, deleted, linked }),
  };
}

describe("Payment Links insight materials", () => {
  it("owns its asset namespace, subscription and permissions, and only matches collectible balances", () => {
    assert.equal(
      paymentLinkInsightMaterials(app)[0]!.asset,
      "app:link-app:payment-link",
    );

    assert.equal(paymentLinkInsightMaterials(app)[0]!.feature, "payments");
    assert.equal(
      paymentLinkInsightMaterials(app)[0]!.bindingLinkRoot,
      "paymentLink",
    );

    assert.deepEqual(
      paymentLinkInsightMaterials(app)[0]!.bindingArgumentRoots,
      ["paymentLink", "payment"],
    );

    assert.ok(
      paymentLinkInsightMaterials(app)[0]!.permissions.some(
        (p) => p.resource === "billing" && p.action === "manage",
      ),
    );

    assert.equal(supportsPaymentLinkInsight(insight), true);
    assert.equal(
      supportsPaymentLinkInsight({
        ...insight,
        facts: { balance: { value: 20 } },
      }),
      false,
    );

    assert.equal(
      supportsPaymentLinkInsight({
        ...insight,
        facts: { ...insight.facts, balance: { value: 0 } },
      }),
      false,
    );
  });

  it("prepares a verified draft without creating or sending a payment", async () => {
    const ctx = setup();
    assert.deepEqual(await paymentLinkDraft(ctx.services, insight), {
      appointmentId: "appointment",
      customerId: "customer",
      customerName: "Sam",
      amount: 20,
    });

    assert.deepEqual(ctx.counts(), {
      created: 0,
      sent: 0,
      deleted: 0,
      linked: 0,
    });

    ctx.appointment.payments[0]!.amount = 100;
    await assert.rejects(
      paymentLinkDraft(ctx.services, insight),
      /no outstanding balance/,
    );
  });

  it("rejects changed balances, recipients and unavailable processors", async () => {
    const ctx = setup();
    ctx.appointment.payments[0]!.amount = 90;
    await assert.rejects(
      paymentLinkDraft(ctx.services, insight),
      /balance changed/,
    );

    ctx.appointment.payments[0]!.amount = 80;
    ctx.appointment.customerId = "another-customer";
    await assert.rejects(
      paymentLinkDraft(ctx.services, insight),
      /no longer eligible/,
    );

    ctx.appointment.customerId = "customer";
    ctx.services.configurationService.getConfiguration = async () =>
      ({}) as any;

    await assert.rejects(
      paymentLinkDraft(ctx.services, insight),
      /default payment processor/,
    );

    assert.equal(ctx.counts().created, 0);
  });

  it("creates only on approval, reuses matching pending links, and never sends automatically", async () => {
    const ctx = setup();
    const draft = await paymentLinkDraft(ctx.services, insight);
    const first = await savePaymentLinkInsight(
      ctx.services,
      ctx.provider,
      app,
      draft,
      context,
    );

    const second = await savePaymentLinkInsight(
      ctx.services,
      ctx.provider,
      app,
      draft,
      context,
    );

    assert.equal(first.id, second.id);
    assert.equal(ctx.payments[0]!.status, "pending");
    assert.equal(ctx.payments[0]!.amount, 20);
    assert.equal(ctx.counts().created, 1);
    assert.equal(ctx.counts().sent, 0);
    assert.equal(ctx.payments[0]!.customerId, "customer");
  });

  it("resolves only a current, matching, unexpired payment destination", async () => {
    const ctx = setup();
    const draft = await paymentLinkDraft(ctx.services, insight);
    const saved = await savePaymentLinkInsight(
      ctx.services,
      ctx.provider,
      app,
      draft,
      context,
    );

    const payment = ctx.payments[0]!;
    const services = {
      ...ctx.services,
      organizationService: {
        getOrganization: async () => ({ slug: "studio" }),
      },
      paymentsService: {
        ...ctx.services.paymentsService,
        getPayment: async () => payment,
      },
    } as unknown as IServicesContainer;

    const resolve = () =>
      resolvePaymentLinkInsightDestination(
        services,
        app,
        "app:link-app:payment-link",
        saved.id,
        insight,
      );

    assert.match((await resolve())!.url, /\/payment\?id=/);
    assert.deepEqual((await resolve())!.templateArguments, {
      payment: { amount: 20 },
    });

    if (payment.method !== "payment-link") {
      throw new Error("Wrong payment method");
    }

    payment.status = "cancelled";
    assert.equal(await resolve(), null);
    payment.status = "pending";
    payment.expiresAt = new Date(0);
    assert.equal(await resolve(), null);
  });

  it("does not reuse expired links and cleans up a failed new link", async () => {
    const ctx = setup();
    ctx.payments.push({
      _id: "old",
      method: "payment-link",
      appId: app._id,
      status: "pending",
      type: "payment",
      customerId: "customer",
      amount: 20,
      expiresAt: new Date(0),
    } as Payment);

    ctx.provider.createPaymentLink = async () => {
      throw new Error("Provider unavailable");
    };

    const draft = await paymentLinkDraft(ctx.services, insight);
    await assert.rejects(
      savePaymentLinkInsight(ctx.services, ctx.provider, app, draft, context),
      /Provider unavailable/,
    );

    assert.equal(ctx.counts().created, 1);
    assert.equal(ctx.counts().deleted, 1);
    assert.equal(ctx.counts().sent, 0);
  });

  it("revalidates the draft on approval and rejects tampered targets", async () => {
    const ctx = setup();
    const draft = await paymentLinkDraft(ctx.services, insight);
    await assert.rejects(
      savePaymentLinkInsight(
        ctx.services,
        ctx.provider,
        app,
        { ...draft, customerId: "other" },
        context,
      ),
      /balance changed/,
    );

    ctx.appointment.payments[0]!.amount = 100;
    await assert.rejects(
      savePaymentLinkInsight(ctx.services, ctx.provider, app, draft, context),
      /no outstanding balance/,
    );

    assert.equal(ctx.counts().created, 0);
  });
});
