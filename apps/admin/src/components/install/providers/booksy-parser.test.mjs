import assert from "node:assert/strict";
import test from "node:test";
import { parseBooksyPage } from "./booksy-parser.ts";

function page() {
  const structured = {
    "@type": "HairSalon",
    name: "Example Barber",
    url: "https://booksy.com/en-us/123_example_barber-shop_1_city",
    logo: "https://d2zdpiztbgorvt.cloudfront.net/logo.jpg",
    address: {
      streetAddress: "123 Main Street",
      addressLocality: "Toronto",
      addressCountry: "CA",
    },
    currenciesAccepted: "CAD",
    openingHoursSpecification: [
      { dayOfWeek: ["Monday", "Tuesday"], opens: "09:00", closes: "17:00" },
    ],
  };

  // The same reference format Booksy's Nuxt payload uses.
  const values = [
    ["ShallowReactive", 1],
    { data: 2 },
    ["ShallowReactive", 3],
    { "business:123": 4 },
    ["Reactive", 5],
    { description: 6, businessCategories: 7, serviceCategories: 10 },
    "About us",
    [8],
    { slug: 9 },
    "barber-shop",
    [11],
    { name: 12, services: 13 },
    "Haircuts",
    [14],
    { name: 15, description: 16, variants: 17 },
    "Cut",
    "Classic cut",
    [18, 22],
    { label: 19, duration: 20, price: 21, type: 26 },
    "Short",
    30,
    40,
    { label: 23, duration: 24, price: 25, type: 27 },
    "Long",
    60,
    60,
    "X",
    "S",
  ];

  return `<script type="application/ld+json">${JSON.stringify(structured)}</script><script type="application/json" id="__NUXT_DATA__">${JSON.stringify(values)}</script>`;
}

test("imports public business details, groups, variants and hours", () => {
  const data = parseBooksyPage(page(), "123");
  assert.equal(data?.name, "Example Barber");
  assert.equal(data?.industry, "hair-salon");
  assert.equal(data?.about, "About us");
  assert.equal(data?.address.addressLocality, "Toronto");
  assert.deepEqual(data?.services, [
    {
      name: "Cut - Short",
      description: "Classic cut",
      group: "Haircuts",
      duration: 30,
      price: 40,
    },
    {
      name: "Cut - Long",
      description: "Classic cut",
      group: "Haircuts",
      duration: 60,
      price: undefined,
    },
  ]);

  assert.deepEqual(data?.schedule?.[0]?.shifts, [
    { start: "09:00", end: "17:00" },
  ]);

  assert.deepEqual(data?.schedule?.[6]?.shifts, []);
});

test("rejects a different listing and tolerates missing embedded data", () => {
  assert.equal(parseBooksyPage(page(), "456"), null);
  const withoutNuxt = page().replace(
    /<script type="application\/json"[\s\S]*?<\/script>/,
    "",
  );

  assert.deepEqual(parseBooksyPage(withoutNuxt, "123")?.services, []);
});

test("removes known locality, region and postal code from a combined street address", () => {
  const html = page().replace(
    '"streetAddress":"123 Main Street","addressLocality":"Toronto"',
    '"streetAddress":"123 Main Street, Suite 2, Toronto, ON M5V 1A1","addressLocality":"Toronto","addressRegion":"ON","postalCode":"M5V 1A1"',
  );

  const address = parseBooksyPage(html, "123")?.address;
  assert.equal(address?.streetAddress, "123 Main Street, Suite 2");
  assert.equal(address?.addressLocality, "Toronto");
  assert.equal(address?.addressRegion, "ON");
  assert.equal(address?.postalCode, "M5V 1A1");
});

test("keeps address parts that cannot be matched safely", () => {
  const html = page().replace("123 Main Street", "123 Main Street, Suite 2");
  assert.equal(
    parseBooksyPage(html, "123")?.address.streetAddress,
    "123 Main Street, Suite 2",
  );
});
