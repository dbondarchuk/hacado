import assert from "node:assert/strict";
import test from "node:test";
import { contextForLayout } from "./layout-service-context";

const services = [
  {
    id: "a",
    name: "First",
    slug: "first",
    pageSlug: "service/first",
    description: "A",
  },
  { id: "b", name: "Second", slug: "second", pageSlug: "", description: "B" },
];

test("service layouts choose a unique matching slug, not the first service", () => {
  assert.deepEqual(
    contextForLayout({ services }, "service", "/service/second").services,
    [services[1]],
  );

  assert.deepEqual(
    contextForLayout({ services }, "service", "/unrelated").services,
    [],
  );

  assert.deepEqual(
    contextForLayout({ services: [services[0]] }, "service", "").services,
    [services[0]],
  );

  assert.deepEqual(
    contextForLayout(
      { services: [services[0], { ...services[1], slug: "first" }] },
      "service",
      "service/first",
    ).services,
    [],
  );

  assert.deepEqual(
    contextForLayout({ services }, "home", "service/second").services,
    services,
  );
});
