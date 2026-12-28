import type { ConnectedAppData } from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  paymentLinkTemplateResourceProvider,
  resolvePaymentLinkTemplateResource,
} from "./template-resources";

test("ordinary communication resources only expose current links for the target appointment", async () => {
  const app = {
    _id: "link-app",
    organizationId: "org",
    status: "connected",
  } as ConnectedAppData;

  const appointment = {
    _id: "appointment",
    status: "confirmed",
    customerId: "customer",
    customer: { name: "Sam" },
    totalPrice: 100,
    payments: [{ method: "cash", status: "paid", type: "payment", amount: 80 }],
  };

  const payment = {
    _id: "payment",
    organizationId: "org",
    method: "payment-link",
    appId: app._id,
    status: "pending",
    type: "payment",
    appointmentId: "appointment",
    customerId: "customer",
    amount: 20,
    publicId: "public-id",
  };

  const services = {
    bookingService: { getAppointment: async () => appointment },
    paymentsService: {
      getPayment: async () => payment,
      getAppointmentPayments: async () => [payment],
    },
    organizationService: { getOrganization: async () => ({ slug: "studio" }) },
    configurationService: {
      getConfigurations: async () => ({
        general: { currency: "CAD" },
        brand: { language: "en" },
      }),
    },
  } as unknown as IServicesContainer;

  const target = { customerId: "customer", appointmentId: "appointment" };
  const asset = "app:link-app:payment-link";
  const provider = paymentLinkTemplateResourceProvider(services);
  assert.equal(
    (await provider.getTemplateResourceDefinitions(app, target)).length,
    1,
  );

  assert.equal(
    (
      await provider.getTemplateResourceDefinitions(app, {
        customerId: "customer",
      })
    ).length,
    1,
  );

  assert.deepEqual(
    await provider.listTemplateResourceOptions(
      app,
      asset,
      { customerId: "customer" },
      { page: 1, limit: 25 },
    ),
    { items: [], hasMore: false },
  );

  const first = await resolvePaymentLinkTemplateResource(
    services,
    app,
    asset,
    "payment",
    target,
  );

  assert.ok(first);
  assert.match(first.arguments.paymentLink, /public-id/);
  assert.equal(
    (
      await provider.listTemplateResourceOptions(app, asset, target, {
        page: 1,
        limit: 25,
      })
    ).items.length,
    1,
  );

  assert.equal(
    await resolvePaymentLinkTemplateResource(services, app, asset, "payment", {
      ...target,
      customerId: "other",
    }),
    null,
  );

  payment.organizationId = "other";
  assert.equal(
    await resolvePaymentLinkTemplateResource(
      services,
      app,
      asset,
      "payment",
      target,
    ),
    null,
  );

  payment.organizationId = "org";

  payment.amount = 19;
  assert.equal(
    await resolvePaymentLinkTemplateResource(
      services,
      app,
      asset,
      "payment",
      target,
    ),
    null,
  );

  payment.amount = 20;
  payment.status = "paid";
  assert.equal(
    await resolvePaymentLinkTemplateResource(
      services,
      app,
      asset,
      "payment",
      target,
    ),
    null,
  );
});
