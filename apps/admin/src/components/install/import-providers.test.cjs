const assert = require("node:assert/strict");
const test = require("node:test");
const { getImportProvider } = require("./import-providers.ts");
const { createProvider } = require("./providers/provider.ts");

const script = (value) =>
  `<script type="application/ld+json">${JSON.stringify(value)}</script>`;

const next = (value) =>
  `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(value)}</script>`;

const meta = {
  name: "Studio",
  address: {
    streetAddress: "1 Main St",
    addressLocality: "Town",
    addressCountry: "US",
  },
  openingHoursSpecification: [
    { dayOfWeek: "Monday", opens: "09:00", closes: "17:00" },
  ],
};

test("only accepts secure provider listing URLs", () => {
  for (const [provider, url] of [
    ["glossgenius", "https://studio.glossgenius.com/"],
    ["setmore", "https://studio.setmore.com/"],
    ["fresha", "https://www.fresha.com/a/studio-place"],
  ]) {
    assert.ok(getImportProvider(provider)?.validateUrl(url));
  }

  for (const [provider, url] of [
    ["glossgenius", "https://glossgenius.com.evil.test/"],
    ["setmore", "https://localhost.setmore.com:444/"],
    ["fresha", "http://www.fresha.com/a/studio"],
    ["fresha", "https://www.fresha.com/account"],
  ]) {
    assert.equal(getImportProvider(provider)?.validateUrl(url), null);
  }
});

test("providers default missing country and currency while preserving provided values", () => {
  let parsed = { name: "Studio", country: "", currency: undefined };
  const provider = createProvider({
    id: "setmore",
    listing: { subdomain: "setmore.com" },
    imageHosts: [],
    parse: () => parsed,
  });

  const url = new URL("https://studio.setmore.com");

  assert.equal(provider.parse("", url).country, "US");
  assert.equal(provider.parse("", url).currency, "USD");
  parsed = { name: "Studio", country: "CA", currency: "CAD" };
  assert.equal(provider.parse("", url).country, "CA");
  assert.equal(provider.parse("", url).currency, "CAD");
  parsed = { name: "Studio", country: "CA", currency: "" };
  assert.equal(provider.parse("", url).country, "CA");
  assert.equal(provider.parse("", url).currency, "USD");
  parsed = null;
  assert.equal(provider.parse("", url), null);
});

test("providers restrict redirects and image hosts to their own listings", () => {
  const booksy = getImportProvider("booksy");
  const original = booksy.validateUrl("https://booksy.com/en-us/123_salon");
  assert.equal(
    booksy.isSameListing(
      original,
      booksy.validateUrl("https://www.booksy.com/en-us/123_new-name"),
    ),
    true,
  );

  assert.equal(
    booksy.isSameListing(
      original,
      booksy.validateUrl("https://booksy.com/en-us/456_other"),
    ),
    false,
  );

  assert.equal(
    booksy.isAllowedImage(
      new URL("https://d2zdpiztbgorvt.cloudfront.net/photo.jpg"),
    ),
    true,
  );

  assert.equal(
    booksy.isAllowedImage(new URL("https://images.fresha.com/photo.jpg")),
    false,
  );

  const fresha = getImportProvider("fresha");
  assert.equal(
    fresha.isAllowedImage(new URL("https://images.fresha.com/photo.jpg")),
    true,
  );

  assert.equal(
    fresha.isAllowedImage(
      new URL("https://images.fresha.com.evil.test/photo.jpg"),
    ),
    false,
  );

  assert.equal(getImportProvider("__proto__"), undefined);
});

test("imports GlossGenius services without treating variable prices as fixed", () => {
  const page =
    script(meta) +
    next({
      props: {
        serverContext: {
          publicUser: {
            business_name: "Studio",
            users: [
              {
                services: [
                  {
                    name: "Cut",
                    total_duration: 30,
                    price: "50",
                    category_name: "Hair",
                  },
                  {
                    name: "Color",
                    total_duration: 60,
                    price: "80",
                    price_varies: true,
                  },
                ],
              },
            ],
          },
        },
      },
    });

  const result = getImportProvider("glossgenius").parse(
    page,
    new URL("https://studio.glossgenius.com"),
  );

  assert.equal(result.services.length, 2);
  assert.equal(result.services[0].group, "Hair");
  assert.equal(result.services[0].price, 50);
  assert.equal(result.services[1].price, undefined);
  assert.deepEqual(result.schedule[0].shifts, [
    { start: "09:00", end: "17:00" },
  ]);
});

test("imports Setmore flight data and category membership", () => {
  const payload = JSON.stringify({
    categories: [{ title: "Lashes", productIds: ["1"] }],
    services: [
      { id: "1", title: "Lash", durationMins: 45, price: 70 },
      { id: "2", title: "Private", durationMins: 20, isPrivate: true },
    ],
    openingHours: [
      {
        displayDay: "Tuesday",
        isOpen: true,
        startHours: 9,
        startMins: 30,
        endHours: 17,
        endMins: 0,
      },
    ],
  });

  const page =
    script(meta) +
    `<script>self.__next_f.push(${JSON.stringify([1, payload])})</script>`;

  const result = getImportProvider("setmore").parse(
    page,
    new URL("https://studio.setmore.com"),
  );

  assert.equal(result.services.length, 1);
  assert.equal(result.services[0].group, "Lashes");
  assert.deepEqual(result.schedule[1].shifts, [
    { start: "09:30", end: "17:00" },
  ]);
});

test("imports Fresha location groups and skips repeated featured items", () => {
  const service = {
    __typename: "Service",
    name: "Facial",
    minInSeconds: 1800,
    priceType: "FIXED",
    retailPrice: { value: 55 },
  };

  const location = {
    name: "Studio",
    description: "About",
    services: [
      { name: "Featured", items: [service] },
      { name: "Facials", items: [service] },
    ],
    galleryDesktopLargeImages: [{ url: "https://images.fresha.com/a.jpg" }],
  };

  const page =
    script({ "@graph": [meta] }) +
    next({
      props: {
        pageProps: {
          dehydratedState: {
            queries: [{ state: { data: { result: { location } } } }],
          },
        },
      },
    });

  const result = getImportProvider("fresha").parse(
    page,
    new URL("https://www.fresha.com/a/studio"),
  );

  assert.equal(result.services.length, 1);
  assert.equal(result.services[0].group, "Facials");
  assert.equal(result.services[0].duration, 30);
  assert.equal(result.services[0].price, 55);
  assert.equal(result.images.length, 1);
});
