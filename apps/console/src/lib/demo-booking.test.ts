import { simulatedPaymentAmount } from "@hacado/page-builder/booking/simulation";
import {
  catalogNodesAtPath,
  filterCatalogNodes,
} from "@hacado/types/configuration/booking";
import assert from "node:assert/strict";
import { test } from "node:test";
import { demoBookingCatalog, demoMembers, demoServices } from "./demo-booking";

test("booking choices use prospect services with simulated staff", () => {
  const choices = demoServices([
    { name: "Cut", description: "A **cut**", durationMinutes: 45, price: 65 },
    { name: "Consultation" },
  ]);

  assert.deepEqual(
    choices.map((choice) => {
      assert.equal(choice.durationType, "fixed");
      if (choice.durationType !== "fixed") {
        throw new Error("Expected a fixed duration");
      }

      return {
        name: choice.name,
        description: choice.description,
        duration: choice.duration,
        price: choice.price,
      };
    }),
    [
      { name: "Cut", description: "A **cut**", duration: 45, price: 65 },
      { name: "Consultation", description: "", duration: 30, price: undefined },
    ],
  );

  assert.ok(
    choices.every(
      (choice) => choice.staff?.[0]?.memberId === demoMembers[0].id,
    ),
  );
});

test("booking catalog groups services while preserving ungrouped choices", () => {
  const services = [
    { name: "Cut", group: " Hair " },
    { name: "Consultation" },
    { name: "Color", group: "hair" },
    { name: "Facial", group: "Skin" },
    { name: "Other", group: "  " },
  ];

  const choices = demoServices(services);
  const catalog = filterCatalogNodes(demoBookingCatalog(services), {
    serviceIds: choices.map((choice) => choice._id),
  });

  const root = catalogNodesAtPath(catalog, []).nodes;
  assert.deepEqual(
    root.map((node) => (node.type === "group" ? node.name : node.id)),
    ["Hair", choices[1]._id, "Skin", choices[4]._id],
  );

  const hair = root[0];
  assert.equal(hair.type, "group");
  if (hair.type !== "group") throw new Error("Expected a group");

  assert.deepEqual(
    catalogNodesAtPath(catalog, [hair.id]).nodes.map((node) =>
      node.type === "service" ? node.serviceId : null,
    ),
    [choices[0]._id, choices[2]._id],
  );
});

test("booking stays flat when no services have groups", () => {
  assert.equal(
    demoBookingCatalog([{ name: "Cut" }, { name: "Color", group: " " }]),
    undefined,
  );
});

test("simulated payments calculate full, percentage and capped fixed deposits", () => {
  assert.equal(simulatedPaymentAmount(undefined, 100), 0);
  assert.equal(
    simulatedPaymentAmount({ mode: "full", currency: "USD" }, 100),
    100,
  );

  assert.equal(
    simulatedPaymentAmount(
      { mode: "percentage", currency: "USD", amount: 25 },
      99.99,
    ),
    25,
  );

  assert.equal(
    simulatedPaymentAmount(
      { mode: "fixed", currency: "USD", amount: 120 },
      100,
    ),
    100,
  );

  assert.equal(
    simulatedPaymentAmount(
      { mode: "percentage", currency: "JPY", amount: 25 },
      99,
    ),
    25,
  );

  assert.equal(simulatedPaymentAmount({ mode: "full", currency: "USD" }, 0), 0);
});
