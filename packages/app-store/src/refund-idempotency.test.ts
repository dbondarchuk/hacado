import assert from "node:assert/strict";
import { test } from "node:test";
import { PaypalClient } from "./apps/paypal/client";
import PaypalConnectedApp from "./apps/paypal/service";
import SquareConnectedApp from "./apps/square/service";
import StripeConnectedApp from "./apps/stripe/service";

const payment = {
  _id: "pay",
  method: "online",
  appName: "stripe",
  externalId: "external",
} as any;

const app = { _id: "app" } as any;
const props = {
  organizationId: "org",
  services: {
    configurationService: {
      getConfiguration: async () => ({ currency: "USD" }),
    },
  },
} as any;

test("Stripe uses the operation key for refunds", async (t) => {
  const service = new StripeConnectedApp(props);
  let options: any;
  t.mock.method(service as any, "getStripeClient", () => ({
    refunds: {
      create: async (_request: unknown, value: unknown) => {
        options = value;
      },
    },
  }));

  t.mock.method(service as any, "stripeAccountOpts", () => ({}));
  assert.equal(
    (
      await service.refundPayment(app, payment, 10, {
        idempotencyKey: "operation-key",
      })
    ).success,
    true,
  );

  assert.equal(options.idempotencyKey, "operation-key");
});

test("Square uses the operation key for refunds", async (t) => {
  const service = new SquareConnectedApp(props);
  t.mock.method(service as any, "getMerchantAccessToken", async () => "access");
  let payload: any;
  t.mock.method(globalThis, "fetch", async (_input: unknown, init: any) => {
    payload = JSON.parse(init.body);
    return Response.json({ refund: { status: "COMPLETED" } });
  });

  const result = await service.refundPayment(
    app,
    { ...payment, appName: "square" },
    10,
    { idempotencyKey: "operation-key" },
  );

  assert.equal(result.success, true);
  assert.equal(payload.idempotency_key, "operation-key");
});

test("PayPal passes the operation key through to the refund request", async (t) => {
  const service = new PaypalConnectedApp(props);
  let key: string | undefined;
  t.mock.method(service as any, "getSimplifiedClient", async () => ({
    refundPayment: async (
      _capture: string,
      _amount: number,
      _currency: string,
      value: string,
    ) => {
      key = value;
      return { ok: true };
    },
  }));

  const result = await service.refundPayment(
    app,
    { ...payment, appName: "paypal" },
    10,
    { idempotencyKey: "operation-key" },
  );

  assert.equal(result.success, true);
  assert.equal(key, "operation-key");
  const client = new PaypalClient("client", "secret", false);
  client.accessToken = "access";
  client.expiresAt = Date.now() + 60000;
  let header: string | null = null;
  t.mock.method(globalThis, "fetch", async (_input: unknown, init: any) => {
    header = new Headers(init.headers).get("PayPal-Request-Id");
    return new Response(null, { status: 201 });
  });

  assert.equal(
    (await client.refundPayment("capture", 10, "USD", "operation-key")).ok,
    true,
  );

  assert.equal(header, "operation-key");
});
