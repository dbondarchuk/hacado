import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import { test } from "node:test";
import { getTemplateArguments } from "./template-arguments";

const props = {
  config: {
    booking: {},
    general: { currency: "USD", country: "US", timeZone: "UTC" },
    brand: { language: "en" },
    social: {},
  },
  adminUrl: "https://admin.example.com",
  websiteUrl: "https://example.com",
} as Parameters<typeof getTemplateArguments>[1];

function services(bookingLink?: string) {
  return {
    pagesService: {
      findBookingUrl: async () => bookingLink,
      findManageAppointmentUrl: async () => "https://example.com/manage",
    },
    connectedAppsService: {
      invokeAppsByScope: async (_scope: string, callback: Function) => [
        await callback(
          { _id: "app123", status: "connected" },
          {
            getTemplateArguments: async (
              _app: unknown,
              context: { mode: string },
            ) => ({
              mode: context.mode,
              reviewLink:
                "https://search.google.com/local/writereview?placeid=1",
            }),
          },
        ),
        await callback(
          { _id: "disconnected", status: "disconnected" },
          { getTemplateArguments: async () => ({ secret: true }) },
        ),
      ],
    },
  } as unknown as Pick<
    IServicesContainer,
    "pagesService" | "connectedAppsService"
  >;
}

test("resolves common and app arguments, with event arguments taking precedence", async () => {
  const args = await getTemplateArguments(
    services("https://example.com/book"),
    {
      ...props,
      additionalProperties: { bookingLink: "https://example.com/offer" },
    },
    { mode: "preview" },
  );

  assert.equal(args.bookingLink, "https://example.com/offer");
  assert.equal(args.manageLink, "https://example.com/manage");
  assert.equal(
    args.reviewLink,
    "https://search.google.com/local/writereview?placeid=1",
  );

  assert.deepEqual(args.apps, {
    app123: {
      mode: "preview",
      reviewLink: "https://search.google.com/local/writereview?placeid=1",
    },
  });
});

test("does not invent a booking link and reserves the app namespace", async () => {
  const args = await getTemplateArguments(services(), props);
  assert.equal((args as Record<string, unknown>).bookingLink, undefined);
  await assert.rejects(
    getTemplateArguments(services(), {
      ...props,
      additionalProperties: { apps: {} },
    }),
    /reserved/,
  );
});
