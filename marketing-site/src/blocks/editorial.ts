/** Home page composed like a product story, using the site color tokens. */
import { productTour } from "../widgets/product-tour";
import {
  block,
  C,
  gap,
  pad,
  radius,
  size,
  sv,
  withClass,
  withEntrance,
} from "./core";
import {
  button,
  container,
  grid,
  heading,
  hoverLink,
  image,
  inlineContainer,
  inlineText,
  text,
  textLink,
} from "./primitives";
import { accordion, checkMark, tilt } from "./widgets";

const titleSize = [
  { value: { value: 2.25, unit: "rem" } },
  { value: { value: 2.5, unit: "rem" }, breakpoint: ["md"] },
];

const heroTitleSize = [
  { value: { value: 2, unit: "rem" } },
  { value: { value: 2.25, unit: "rem" }, breakpoint: ["sm"] },
];

const heroTitleStyle = {
  fontWeight: sv("500"),
  letterSpacing: sv({ value: -0.045, unit: "rem" }),
  lineHeight: sv({ value: 1.1, unit: "" }),
  textAlign: sv("center"),
  color: sv(C.foreground),
  width: size(100, "%"),
};

const stackedTitleInner = {
  display: sv("flex"),
  flexDirection: sv("column"),
  alignItems: sv("center"),
  justifyContent: sv("center"),
};

function homeHeroTitles(lead: string, em: string) {
  const desktop = heading(
    "h1",
    lead,
    {
      ...heroTitleStyle,
      fontSize: [{ value: { value: 3.6, unit: "rem" } }],
      hide: [
        { value: true, breakpoint: ["max-md"] },
        { value: false, breakpoint: ["md"] },
      ],
    },
    [inlineText(em)],
    stackedTitleInner,
  );

  const twoLine = withClass(
    heading(
      "h1",
      lead,
      {
        ...heroTitleStyle,
        fontSize: heroTitleSize,
        hide: [{ value: true, breakpoint: ["md"] }],
      },
      [inlineText(em)],
      stackedTitleInner,
    ),
    "max-[359px]:hidden",
  );

  const threeLine = withClass(
    heading(
      "h1",
      "A booking",
      {
        ...heroTitleStyle,
        fontSize: [{ value: { value: 2, unit: "rem" } }],
        hide: [{ value: true, breakpoint: ["md"] }],
      },
      [inlineText("website with"), inlineText("your name on it.")],
      stackedTitleInner,
    ),
    "hidden max-[359px]:flex",
  );

  return [threeLine, twoLine, desktop];
}

const autoMargin = sv({
  top: { value: 0, unit: "rem" },
  bottom: { value: 0, unit: "rem" },
  left: "auto",
  right: "auto",
});

const sectionPad = [
  ...pad(2.75, 1.25, 2.75, 1.25),
  {
    value: {
      top: { value: 4.5, unit: "rem" },
      right: { value: 1.5, unit: "rem" },
      bottom: { value: 4.5, unit: "rem" },
      left: { value: 1.5, unit: "rem" },
    },
    breakpoint: ["md"],
  },
];

function withId<T>(node: T, id?: string) {
  if (!id) return node;
  const target = node as T & { base?: { id?: string; className?: string } };
  target.base = { ...target.base, id };
  return target;
}

function displayTitle(
  level: "h1" | "h2",
  lead: string,
  em: string,
  fontSize: unknown,
  color = C.foreground,
  stacked = false,
  maxWidthRem = 60,
) {
  const style = {
    fontSize,
    fontWeight: sv("500"),
    letterSpacing: sv({ value: -0.045, unit: "rem" }),
    lineHeight: sv({ value: 1.1, unit: "" }),
    textAlign: sv("center"),
    color: sv(color),
    maxWidth: size(maxWidthRem, "rem"),
    width: size(100, "%"),
  };

  if (stacked) {
    return heading(level, lead, style, [inlineText(em)], {
      display: sv("flex"),
      flexDirection: sv("column"),
      alignItems: sv("center"),
      justifyContent: sv("center"),
    });
  }

  return heading(level, `${lead} ${em}`.replace(/\s+/g, " ").trim(), style);
}

function centeredCopy(children: unknown[]) {
  return container(children, {
    alignItems: sv("center"),
    textAlign: sv("center"),
    gap: gap(1),
    maxWidth: size(64, "rem"),
    width: size(100, "%"),
    margin: autoMargin,
  });
}

function pageWidth(
  children: unknown[],
  id?: string,
  style: Record<string, unknown> = {},
) {
  return withId(
    container(children, {
      maxWidth: size(72, "rem"),
      width: size(100, "%"),
      margin: autoMargin,
      padding: sectionPad,
      gap: gap(1.5),
      alignItems: sv("center"),
      ...style,
    }),
    id,
  );
}

export type EditorialBits = {
  href: string;
  title: string;
  body: string;
  kicker?: string;
};

export type EditorialHomeInput = {
  banner: string;
  eyebrow: string;
  eyebrowPhrases: string[];
  titleLead: string;
  titleEm: string;
  body: string;
  note: string;
  industries: string[];
  signupUrl: string;
  integrations: { name: string; src: string }[];
  integrationsHref: string;
  audienceKicker: string;
  audienceTitleLead: string;
  audienceTitleEm: string;
  audienceBody: string;
  audiences: EditorialBits[];
  ai: {
    kicker: string;
    titleLead: string;
    titleEm: string;
    body: string;
    bullets: { href: string; title: string; body: string }[];
    signupUrl: string;
    signupLabel: string;
    secondaryLinks: { href: string; label: string }[];
  };
  insights: {
    titleLead: string;
    titleEm: string;
    body: string;
    opportunities: { title: string; body: string }[];
    steps: { title: string; body: string }[];
    controls: string;
    availability: string;
    href: string;
    linkLabel: string;
  };
  featuresKicker: string;
  featuresTitleLead: string;
  featuresTitleEm: string;
  featuresBody?: string;
  features: EditorialBits[];
  templates: {
    kicker: string;
    titleLead: string;
    titleEm: string;
    body: string;
    href: string;
    cta: string;
    images: { src: string; alt: string; name?: string; href?: string }[];
  };
  discover: {
    titleLead: string;
    titleEm: string;
    body: string;
    points: { href: string; title: string; body: string }[];
    href: string;
    linkLabel: string;
  };
  stepsKicker: string;
  stepsTitleLead: string;
  stepsTitleEm: string;
  stepsBody?: string;
  steps: { n: string; title: string; body: string }[];
  storiesKicker: string;
  storiesTitleLead: string;
  storiesTitleEm: string;
  storiesBody?: string;
  testimonial: { quote: string; name: string; role: string; url?: string };
  compareKicker: string;
  compareTitleLead: string;
  compareTitleEm: string;
  compareBody: string;
  compareHref: string;
  compareTable: unknown;
  pricingKicker: string;
  pricingTitleLead: string;
  pricingTitleEm: string;
  pricingBody?: string;
  plans: {
    name: string;
    subtitle: string;
    price: string;
    period: string;
    footnote: string;
    badge?: string;
    cta: string;
    featured?: boolean;
    includes?: string;
    benefits: string[];
    href: string;
  }[];
  pricingDetailsHref: string;
  faqKicker: string;
  faqTitleLead: string;
  faqTitleEm: string;
  faqs: { q: string; a: string }[];
  ctaKicker: string;
  ctaTitleLead: string;
  ctaTitleEm: string;
  ctaBody: string;
  ctaLabel: string;
};

function homeHero(input: EditorialHomeInput) {
  return withId(
    block("PageHero", {
      style: {
        padding: [
          ...pad(1.5, 1.25, 0.75, 1.25),
          {
            value: {
              top: { value: 5.25, unit: "rem" },
              right: { value: 1.5, unit: "rem" },
              bottom: { value: 1, unit: "rem" },
              left: { value: 1.5, unit: "rem" },
            },
            breakpoint: ["md"],
          },
        ],
        display: sv("flex"),
        flexDirection: sv("column"),
        alignItems: sv("center"),
        backgroundColor: sv(C.background),
        width: size(100, "%"),
      },
      props: {
        title: {
          children: [
            container(
              [
                ...homeHeroTitles(input.titleLead, input.titleEm),
                text(input.body, {
                  color: sv(C.body),
                  fontSize: size(1.125),
                  lineHeight: sv({ value: 1.55, unit: "" }),
                  textAlign: sv("center"),
                  maxWidth: size(42.5, "rem"),
                  padding: pad(1, 0, 0, 0),
                }),
                inlineContainer(
                  [
                    button(
                      "Create my booking site",
                      input.signupUrl,
                      "primary",
                      undefined,
                      {
                        minHeight: size(2.75, "rem"),
                        padding: pad(0.7, 1.2, 0.7, 1.2),
                        fontSize: size(0.9375),
                      },
                    ),
                    textLink("Browse templates", input.templates.href, {
                      fontSize: size(0.9375),
                    }),
                  ],
                  {
                    gap: [
                      { value: { value: 0.75, unit: "rem" } },
                      {
                        value: { value: 1.1, unit: "rem" },
                        breakpoint: ["md"],
                      },
                    ],
                    justifyContent: sv("center"),
                    flexWrap: sv("wrap"),
                    alignItems: sv("center"),
                    flexDirection: [
                      { value: "column" },
                      { value: "row", breakpoint: ["md"] },
                    ],
                    padding: pad(1.25, 0, 0, 0),
                  },
                ),
                inlineText(input.note, {
                  fontSize: size(0.8125),
                  color: sv(C.mutedFg),
                  textAlign: sv("center"),
                  padding: pad(0.5, 0, 0, 0),
                }),
              ],
              {
                alignItems: sv("center"),
                textAlign: sv("center"),
                gap: gap(0),
                maxWidth: size(64, "rem"),
                width: size(100, "%"),
                margin: autoMargin,
              },
            ),
          ],
        },
        subtitle: { children: [] },
        buttons: { children: [] },
      },
    }),
    "top",
  );
}

function demoHint(copy: string, hide: Record<string, unknown>[]) {
  return inlineText(copy, {
    fontSize: size(0.8125),
    color: sv(C.mutedFg),
    textAlign: sv("center"),
    hide,
  });
}

function demo() {
  return container(
    [
      demoHint("Try Hacado for yourself. Click anywhere to explore.", [
        { value: true, breakpoint: ["max-md"] },
        { value: false, breakpoint: ["md"] },
      ]),
      demoHint("Try Hacado for yourself. Tap anywhere to explore.", [
        { value: true, breakpoint: ["md"] },
      ]),
      productTour(),
    ],
    {
      width: size(100, "%"),
      maxWidth: size(72, "rem"),
      margin: autoMargin,
      padding: [
        ...pad(0.85, 1.25, 1.5, 1.25),
        {
          value: {
            top: { value: 0.5, unit: "rem" },
            right: { value: 1.5, unit: "rem" },
            bottom: { value: 1.75, unit: "rem" },
            left: { value: 1.5, unit: "rem" },
          },
          breakpoint: ["md"],
        },
      ],
      gap: gap(0.55),
      alignItems: sv("center"),
    },
  );
}

function stepRail(steps: EditorialHomeInput["steps"]) {
  return withId(
    grid(
      steps.map((item) =>
        container(
          [
            inlineText(item.n, {
              fontSize: size(0.75),
              fontWeight: sv("500"),
              color: sv(C.brand),
            }),
            heading("h3", item.title, {
              fontSize: size(1),
              fontWeight: sv("500"),
              letterSpacing: sv({ value: -0.02, unit: "rem" }),
            }),
            text(item.body, {
              color: sv(C.mutedFg),
              fontSize: size(0.875),
              lineHeight: sv({ value: 1.5, unit: "" }),
            }),
          ],
          {
            gap: gap(0.35),
            padding: pad(0.35, 0.15, 0, 0.15),
            height: size(100, "%"),
          },
        ),
      ),
      "1fr 1fr 1fr",
      {
        gap: gap(1.25),
        width: size(100, "%"),
        alignItems: sv("stretch"),
        gridTemplateColumns: [
          { value: "1fr" },
          { value: "1fr 1fr 1fr", breakpoint: ["md"] },
        ],
      },
    ),
    "how-it-works",
  );
}

function trustMark(item: { name: string; src: string }) {
  return inlineContainer(
    [
      image(item.src, item.name, {
        width: size(1.05, "rem"),
        height: size(1.05, "rem"),
        maxWidth: size(1.05, "rem"),
        minWidth: size(1.05, "rem"),
        objectFit: sv("contain"),
        borderRadius: radius(0),
        display: sv("block"),
      }),
      inlineText(item.name, {
        fontSize: size(0.8125),
        fontWeight: sv("500"),
        color: sv(C.foreground),
        whiteSpace: sv("nowrap"),
      }),
    ],
    { gap: gap(0.4), alignItems: sv("center") },
  );
}

function trust(input: EditorialHomeInput) {
  return withEntrance(
    container(
      [
        inlineContainer(
          [
            inlineText("Works with the tools you already use", {
              fontSize: size(0.875),
              color: sv(C.mutedFg),
            }),
            ...input.integrations.map((item) => trustMark(item)),
            textLink("All integrations", input.integrationsHref, {
              fontSize: size(0.875),
            }),
          ],
          {
            gap: gap(0.5),
            flexWrap: sv("wrap"),
            justifyContent: sv("center"),
          },
        ),
      ],
      {
        width: size(100, "%"),
        alignItems: sv("center"),
        padding: pad(0.25, 1.25, 1.5, 1.25),
      },
    ),
  );
}

function lane(title: string, items: EditorialBits[], index = 0) {
  return container(
    [
      heading("h3", title, {
        fontSize: size(1.35),
        fontWeight: sv("500"),
        letterSpacing: sv({ value: -0.03, unit: "rem" }),
      }),
      container(
        items.map((item, index) => {
          const external = /^https?:\/\//.test(item.href);
          return block("Link", {
            props: {
              url: item.href,
              target: external ? "_blank" : "_self",
              children: [
                inlineText(String(index + 1).padStart(2, "0"), {
                  fontSize: size(0.75),
                  color: sv(C.mutedFg),
                }),
                container(
                  [
                    inlineText(item.title, {
                      fontSize: size(0.95),
                      fontWeight: sv("500"),
                      color: sv(C.foreground),
                    }),
                    text(item.body, {
                      color: sv(C.mutedFg),
                      fontSize: size(0.8125),
                      lineHeight: sv({ value: 1.45, unit: "" }),
                    }),
                  ],
                  { gap: gap(0.15) },
                ),
              ],
            },
            style: {
              display: sv("grid"),
              gridTemplateColumns: [{ value: "1.6rem 1fr" }],
              gap: gap(0.65),
              alignItems: sv("start"),
              padding: pad(0.75, 0, 0.75, 0),
              borderStyle: sv("solid"),
              borderColor: sv(C.border),
              borderWidth: [
                {
                  value: {
                    top: { value: index === 0 ? 0 : 1, unit: "px" },
                    right: { value: 0, unit: "px" },
                    bottom: { value: 0, unit: "px" },
                    left: { value: 0, unit: "px" },
                  },
                },
              ],
              textDecoration: sv("none"),
              color: sv(C.foreground),
              width: size(100, "%"),
              transition: sv("background-color 180ms ease"),
              backgroundColor: [
                { value: "transparent" },
                {
                  value: C.secondary,
                  state: [{ state: "hover", target: { type: "self" } }],
                },
              ],
            },
          });
        }),
        { gap: gap(0), width: size(100, "%") },
      ),
    ],
    {
      gap: gap(0.85),
      padding: pad(1.35, 1.25, 0.6, 1.25),
      backgroundColor: sv(C.muted),
      borderRadius: radius(20),
      height: size(100, "%"),
      width: size(100, "%"),
      ...tilt(index),
    },
  );
}

function featureSuite(input: EditorialHomeInput) {
  const mid = Math.ceil(input.features.length / 2);
  return withEntrance(
    pageWidth(
      [
        centeredCopy([
          displayTitle(
            "h2",
            input.featuresTitleLead,
            input.featuresTitleEm,
            titleSize,
          ),
          ...(input.featuresBody
            ? [
                text(input.featuresBody, {
                  color: sv(C.mutedFg),
                  fontSize: size(1.02),
                  lineHeight: sv({ value: 1.55, unit: "" }),
                  textAlign: sv("center"),
                }),
              ]
            : []),
          textLink("All features", "/features", {
            fontSize: size(0.95),
          }),
        ]),
        grid(
          [
            lane("Booking and payments", input.features.slice(0, mid), 0),
            lane("Managing your business", input.features.slice(mid), 1),
          ],
          "1fr 1fr",
          {
            gap: gap(0.75),
            width: size(100, "%"),
            alignItems: sv("stretch"),
            gridTemplateColumns: [
              { value: "1fr" },
              { value: "1fr 1fr", breakpoint: ["md"] },
            ],
          },
        ),
      ],
      "product",
    ),
  );
}

function discoverBand(input: EditorialHomeInput) {
  const discover = input.discover;

  return withEntrance(
    withId(
      pageWidth(
        [
          centeredCopy([
            displayTitle(
              "h2",
              discover.titleLead,
              discover.titleEm,
              titleSize,
              C.foreground,
              true,
            ),
            text(discover.body, {
              color: sv(C.mutedFg),
              fontSize: size(1.02),
              lineHeight: sv({ value: 1.55, unit: "" }),
              textAlign: sv("center"),
            }),
            textLink(discover.linkLabel, discover.href, {
              fontSize: size(0.95),
            }),
          ]),
          grid(
            discover.points.map((point) =>
              block("Link", {
                props: {
                  url: point.href,
                  target: "_self",
                  children: [
                    heading("h3", point.title, {
                      fontSize: size(1.1),
                      fontWeight: sv("500"),
                      letterSpacing: sv({ value: -0.02, unit: "rem" }),
                    }),
                    text(point.body, {
                      color: sv(C.mutedFg),
                      fontSize: size(0.875),
                      lineHeight: sv({ value: 1.5, unit: "" }),
                    }),
                  ],
                },
                style: {
                  display: sv("flex"),
                  flexDirection: sv("column"),
                  gap: gap(0.35),
                  padding: pad(0.25, 0.15, 0.25, 0.15),
                  textDecoration: sv("none"),
                  color: sv(C.foreground),
                  height: size(100, "%"),
                  transition: sv("background-color 180ms ease"),
                  backgroundColor: [
                    { value: "transparent" },
                    {
                      value: C.secondary,
                      state: [{ state: "hover", target: { type: "self" } }],
                    },
                  ],
                },
              }),
            ),
            "1fr 1fr 1fr",
            {
              gap: gap(0.75),
              width: size(100, "%"),
              alignItems: sv("stretch"),
              gridTemplateColumns: [
                { value: "1fr" },
                { value: "1fr 1fr 1fr", breakpoint: ["md"] },
              ],
            },
          ),
        ],
        "found",
      ),
    ),
  );
}

function templateShowcase(input: EditorialHomeInput) {
  const templates = input.templates;
  return withEntrance(
    pageWidth([
      centeredCopy([
        displayTitle("h2", templates.titleLead, templates.titleEm, titleSize),
        text(templates.body, {
          color: sv(C.mutedFg),
          fontSize: size(1.02),
          lineHeight: sv({ value: 1.55, unit: "" }),
          textAlign: sv("center"),
        }),
      ]),
      grid(
        templates.images.map((shot) =>
          container(
            [
              image(
                shot.src,
                shot.alt,
                {
                  height: [
                    { value: { value: 14, unit: "rem" } },
                    { value: { value: 18, unit: "rem" }, breakpoint: ["md"] },
                  ],
                  objectFit: sv("cover"),
                  objectPosition: [{ value: { x: 50, y: 0 } }],
                  borderRadius: radius(14),
                  borderStyle: sv("solid"),
                  borderWidth: size(1, "px"),
                  borderColor: sv(C.border),
                  width: size(100, "%"),
                },
                shot.href ?? templates.href,
              ),
              inlineContainer(
                [
                  inlineText(shot.name ?? shot.alt, {
                    fontSize: size(0.875),
                    fontWeight: sv("500"),
                    color: sv(C.foreground),
                  }),
                  hoverLink("Live demo ↗", shot.href ?? templates.href, {
                    fontSize: size(0.8125),
                  }),
                ],
                {
                  justifyContent: sv("space-between"),
                  width: size(100, "%"),
                  gap: gap(0.5),
                },
              ),
            ],
            { gap: gap(0.5), width: size(100, "%") },
          ),
        ),
        "1fr 1fr",
        {
          gap: gap(1.1),
          width: size(100, "%"),
          alignItems: sv("stretch"),
          gridTemplateColumns: [
            { value: "1fr" },
            { value: "1fr 1fr", breakpoint: ["md"] },
          ],
        },
      ),
      textLink(templates.cta, templates.href, {
        fontSize: size(0.95),
      }),
    ]),
  );
}

function servicesCard() {
  const rows = [
    ["Structured Gel Manicure", "$80"],
    ["Classic Gel Polish", "$65"],
    ["Spa Pedicure &amp; Care", "$75"],
  ]
    .map(
      ([name, price]) =>
        `<div class="svc"><span>${name}</span><span>${price}</span></div>`,
    )
    .join("");
  return `<div class="artifact"><div class="artifact-head"><span class="artifact-title">Services</span><span class="pill">Mon–Sat · 9am–6pm</span></div>${rows}<div class="artifact-foot"><span class="hint">Opens live calendar</span><span class="book">Book now <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></span></div></div>`;
}

function smsCard() {
  return `<div class="artifact"><div class="artifact-head"><span class="sms-label">Night-before SMS</span><span class="pill">Edit</span></div><div class="vars"><span class="var">{client_name}</span><span class="var">{service}</span><span class="var">{time}</span></div><div class="sms">Hi <b>Emily</b>, reminder for your <b>Structured Gel Manicure</b> tomorrow at <b>10:15 AM</b>. Reply C to confirm.</div></div>`;
}

function moveCard() {
  return `<div class="artifact"><div class="artifact-head"><span class="artifact-title">Megan Brooks</span><span class="pill">Thu · 2:00</span></div><div class="svc"><span>Structured Gel Manicure</span><span>moved</span></div><div class="hint">Drafted the new time. Nothing is sent yet.</div></div>`;
}

function rebookCard() {
  const rows = [
    ["Lauren", "6 weeks"],
    ["Claire", "5 weeks"],
    ["Hannah", "8 weeks"],
    ["Ashley", "4 weeks"],
  ]
    .map(
      ([name, ago]) =>
        `<div class="svc"><span>${name}</span><span>${ago}</span></div>`,
    )
    .join("");
  return `<div class="artifact"><div class="artifact-head"><span class="sms-label">Rebook</span><span class="pill">4 clients</span></div>${rows}</div>`;
}

/**
 * Played by a script. Site color tokens are HSL components, so every paint
 * uses hsl(var(--token)). The field stays empty until a line is sent.
 */
function liveAvoChat(lines: { who: "You" | "Avo"; text: string }[]) {
  const payload = JSON.stringify({
    lines,
    cards: [servicesCard(), smsCard(), moveCard(), rebookCard()],
  });
  const html = `<style>
#avo-hero-chat, #avo-hero-chat * { box-sizing: border-box; }
#avo-hero-chat { width: 100%; max-width: 28rem; height: 36.875rem; margin: 0 auto; display: flex; flex-direction: column; background: hsl(var(--background)); color: hsl(var(--foreground)); border: 1px solid hsl(var(--border) / 0.7); border-radius: 0; overflow: hidden; text-align: left; font-family: inherit; box-shadow: 0 10px 30px -18px hsl(var(--foreground) / 0.28); }
#avo-hero-chat .top { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .5rem .75rem; border-bottom: 1px solid hsl(var(--border) / 0.7); background: hsl(var(--background)); flex: none; }
#avo-hero-chat .brand { display: inline-flex; align-items: center; gap: .375rem; font-size: .875rem; font-weight: 500; line-height: 1; }
#avo-hero-chat .spark { width: 1rem; height: 1rem; color: hsl(var(--primary)); flex: none; }
#avo-hero-chat .iconbtn { width: 1.75rem; height: 1.75rem; border: 0; border-radius: 999px; background: transparent; color: hsl(var(--muted-foreground)); display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; }
#avo-hero-chat .iconbtn svg { width: 1rem; height: 1rem; }
#avo-hero-chat .stream { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: .8rem; padding: .9rem 1rem; background: hsl(var(--muted)); }
#avo-hero-chat .m { display: flex; flex-direction: column; width: fit-content; max-width: 92%; }
#avo-hero-chat .m.you { align-self: flex-end; align-items: flex-end; max-width: 84%; }
#avo-hero-chat .m.avo { align-self: stretch; align-items: stretch; width: auto; max-width: 100%; }
#avo-hero-chat .who { font-size: .66rem; font-weight: 500; color: hsl(var(--muted-foreground)); margin: 0 .2rem .2rem; }
#avo-hero-chat .bubble { border-radius: 1rem; font-size: .8125rem; line-height: 1.45; overflow-wrap: break-word; }
#avo-hero-chat .bubble p { margin: 0; }
#avo-hero-chat .m.you .bubble { background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); border-bottom-right-radius: .3rem; padding: .55rem .8rem; }
#avo-hero-chat .m.avo .bubble { background: transparent; color: hsl(var(--foreground)); border-radius: 0; padding: .15rem .2rem; max-width: 100%; }
#avo-hero-chat .artifact { margin-top: .65rem; border: 1px solid hsl(var(--border)); border-radius: .75rem; background: hsl(var(--muted)); padding: .7rem; }
#avo-hero-chat .artifact-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding-bottom: .45rem; margin-bottom: .45rem; border-bottom: 1px solid hsl(var(--border)); }
#avo-hero-chat .artifact-title { font-family: var(--font-secondary), Georgia, serif; font-size: .82rem; font-weight: 600; }
#avo-hero-chat .sms-label { font-size: .66rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: hsl(var(--accent-foreground)); }
#avo-hero-chat .pill { font-size: .62rem; font-weight: 500; padding: .12rem .45rem; border-radius: 999px; background: hsl(var(--background)); border: 1px solid hsl(var(--border)); color: hsl(var(--muted-foreground)); }
#avo-hero-chat .svc { display: flex; align-items: center; justify-content: space-between; gap: .5rem; background: hsl(var(--background)); border: 1px solid hsl(var(--border)); border-radius: .5rem; padding: .35rem .5rem; margin-bottom: .35rem; font-size: .72rem; }
#avo-hero-chat .svc span:last-child { font-weight: 600; }
#avo-hero-chat .artifact-foot { display: flex; align-items: center; justify-content: space-between; gap: .5rem; margin-top: .15rem; }
#avo-hero-chat .hint { font-size: .62rem; color: hsl(var(--muted-foreground)); }
#avo-hero-chat .book { display: inline-flex; align-items: center; gap: .25rem; padding: .2rem .6rem; border-radius: 999px; background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); font-size: .68rem; font-weight: 500; }
#avo-hero-chat .vars { display: flex; flex-wrap: wrap; gap: .25rem; margin-bottom: .4rem; }
#avo-hero-chat .var { font-family: ui-monospace, monospace; font-size: .62rem; font-weight: 500; padding: .08rem .3rem; border-radius: .25rem; background: hsl(var(--secondary)); }
#avo-hero-chat .sms { background: hsl(var(--background)); border: 1px solid hsl(var(--border)); border-radius: .5rem; padding: .45rem .55rem; font-size: .72rem; line-height: 1.45; }
#avo-hero-chat .sms b { font-weight: 600; color: hsl(var(--primary)); }
#avo-hero-chat .think { align-self: flex-start; }
#avo-hero-chat .dots { display: inline-flex; gap: .28rem; align-items: center; height: 2rem; padding: 0 .75rem; border-radius: 1rem; background: hsl(var(--background)); border: 1px solid hsl(var(--border)); }
#avo-hero-chat .dots i { display: block; width: 5px; height: 5px; border-radius: 99px; background: hsl(var(--muted-foreground)); animation: avo-dot 1.15s ease-in-out infinite; }
#avo-hero-chat .dots i:nth-child(2) { animation-delay: .16s; }
#avo-hero-chat .dots i:nth-child(3) { animation-delay: .32s; }
@keyframes avo-dot { 0%, 60%, 100% { transform: translateY(0); opacity: .4; } 30% { transform: translateY(-3px); opacity: 1; } }
#avo-hero-chat .bar { flex: none; padding: .7rem; border-top: 1px solid hsl(var(--border)); background: hsl(var(--background)); }
#avo-hero-chat .field { display: flex; align-items: center; gap: .5rem; min-height: 2.5rem; padding: .4rem .45rem .4rem .85rem; border: 1px solid hsl(var(--border)); border-radius: 1rem; background: hsl(var(--muted)); }
#avo-hero-chat .ph { flex: 1; font-size: .78rem; line-height: 1.35; color: hsl(var(--muted-foreground)); }
#avo-hero-chat .typed { flex: 1; font-size: .78rem; line-height: 1.35; color: hsl(var(--foreground)); display: none; }
#avo-hero-chat .caret { width: 1.5px; height: 13px; background: hsl(var(--accent-foreground)); display: none; animation: avo-caret .75s steps(1) infinite; }
@keyframes avo-caret { 0%, 45% { opacity: 1; } 45.01%, 100% { opacity: 0; } }
#avo-hero-chat .field.is-typing .ph { display: none; }
#avo-hero-chat .field.is-typing .typed { display: block; }
#avo-hero-chat .field.is-typing .caret { display: inline-block; }
#avo-hero-chat .send { width: 1.75rem; height: 1.75rem; margin-left: auto; border: 0; border-radius: .7rem; background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); display: flex; align-items: center; justify-content: center; flex: none; cursor: pointer; padding: 0; }
#avo-hero-chat .send svg { width: .85rem; height: .85rem; }
</style>
<div id="avo-hero-chat" aria-label="Sample chat with Avo">
  <div class="top">
    <span class="brand"><svg class="spark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"></path><path d="M20 3v4"></path><path d="M22 5h-4"></path><path d="M4 17v2"></path><path d="M5 18H3"></path></svg>Avo</span>
    <button type="button" class="iconbtn" id="avo-new" aria-label="New chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.375 2.625a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4Z"></path></svg></button>
  </div>
  <div class="stream" id="avo-stream"></div>
  <div class="bar"><div class="field" id="avo-field"><span class="ph" id="avo-ph">Ask Avo to build a page, draft an SMS, or manage bookings...</span><span class="typed" id="avo-typed"></span><span class="caret" id="avo-caret" aria-hidden="true"></span><button type="button" class="send" id="avo-send" aria-label="Replay conversation"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg></button></div></div>
</div>
<script>
(function () {
  var root = document.getElementById("avo-hero-chat");
  if (!root) return;
  var data = ${payload};
  var stream = document.getElementById("avo-stream");
  var field = document.getElementById("avo-field");
  var typed = document.getElementById("avo-typed");
  var gen = (root.__gen || 0) + 1;
  root.__gen = gen;
  root.addEventListener("hacado-html-unmount", function () {
    root.__gen = (root.__gen || 0) + 1;
  });
  var runId = 0;
  function alive(id) {
    return id === runId && root.__gen === gen && document.body.contains(root);
  }
  function wait(ms, id) {
    return new Promise(function (resolve) {
      setTimeout(function () { resolve(alive(id)); }, ms);
    });
  }
  function scroll() { stream.scrollTop = stream.scrollHeight; }
  function youBubble(text) {
    var row = document.createElement("div");
    row.className = "m you";
    row.innerHTML = '<span class="who">You</span><div class="bubble"></div>';
    row.querySelector(".bubble").textContent = text;
    stream.appendChild(row);
    scroll();
  }
  function avoBubble(text, card) {
    var row = document.createElement("div");
    row.className = "m avo";
    row.innerHTML = '<span class="who">Avo</span><div class="bubble"><p></p>' + card + "</div>";
    row.querySelector("p").textContent = text;
    stream.appendChild(row);
    scroll();
  }
  function dots() {
    var row = document.createElement("div");
    row.className = "think";
    row.innerHTML = '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>';
    stream.appendChild(row);
    scroll();
    return row;
  }
  function showAll() {
    stream.innerHTML = "";
    field.classList.remove("is-typing");
    typed.textContent = "";
    var avo = 0;
    data.lines.forEach(function (line) {
      if (line.who === "You") youBubble(line.text);
      else avoBubble(line.text, data.cards[avo++] || "");
    });
  }
  async function play(id) {
    stream.innerHTML = "";
    field.classList.remove("is-typing");
    typed.textContent = "";
    var avo = 0;
    for (var i = 0; i < data.lines.length; i++) {
      var line = data.lines[i];
      if (!alive(id)) return;
      if (line.who === "You") {
        field.classList.add("is-typing");
        typed.textContent = "";
        for (var c = 0; c < line.text.length; c++) {
          typed.textContent += line.text.charAt(c);
          if (!(await wait(34, id))) return;
        }
        if (!(await wait(420, id))) return;
        field.classList.remove("is-typing");
        typed.textContent = "";
        youBubble(line.text);
        if (!(await wait(450, id))) return;
      } else {
        var thinking = dots();
        if (!(await wait(1100, id))) return;
        thinking.remove();
        avoBubble(line.text, data.cards[avo++] || "");
        if (!(await wait(i === data.lines.length - 1 ? 2600 : 1700, id))) return;
      }
    }
    if (alive(id)) play(id);
  }
  function start() {
    var id = ++runId;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) showAll();
    else play(id);
  }
  document.getElementById("avo-new").addEventListener("click", function () {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) showAll();
    else start();
  });
  function begin() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) showAll();
    else start();
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries[0] && entries[0].isIntersecting) {
        io.disconnect();
        begin();
      }
    }, { threshold: 0.35, rootMargin: "0px 0px -10% 0px" });
    io.observe(root);
  } else {
    begin();
  }
})();
</script>`;

  return block("CustomHTML", {
    props: { html },
    style: { width: size(100, "%") },
  });
}

function aiBand(input: EditorialHomeInput) {
  const ai = input.ai;
  const lines: { who: "You" | "Avo"; text: string }[] = [
    {
      who: "You",
      text: "Avo, build a services page with prices and a book button.",
    },
    {
      who: "Avo",
      text: "Done. Three services, your hours, and Book now opens the calendar.",
    },
    { who: "You", text: "Avo, write the reminder text for the night before." },
    {
      who: "Avo",
      text: "Drafted. It uses the client’s name, the service, and the time. You can still edit it.",
    },
    { who: "You", text: "Avo, move Megan to Thursday at 2." },
    {
      who: "Avo",
      text: "Thursday at 2:00 is open. I moved her and drafted the new time.",
    },
    { who: "You", text: "Avo, who has not rebooked this month?" },
    {
      who: "Avo",
      text: "Four clients. I drafted a short note for each. Nothing is sent yet.",
    },
  ];
  return withEntrance(
    withId(
      container(
        [
          pageWidth(
            [
              centeredCopy([
                displayTitle(
                  "h2",
                  ai.titleLead,
                  ai.titleEm,
                  titleSize,
                  C.foreground,
                  true,
                ),
                text(ai.body, {
                  color: sv(C.mutedFg),
                  fontSize: size(1.02),
                  lineHeight: sv({ value: 1.55, unit: "" }),
                  textAlign: sv("center"),
                }),
              ]),
              container([liveAvoChat(lines)], {
                width: size(100, "%"),
                maxWidth: size(28, "rem"),
                margin: autoMargin,
              }),
              container(
                [
                  button(ai.signupLabel, ai.signupUrl, "primary", undefined, {
                    flexShrink: sv(0),
                  }),
                  container(
                    ai.secondaryLinks.map((item) =>
                      textLink(item.label, item.href, {
                        fontSize: size(0.95),
                      }),
                    ),
                    {
                      display: sv("flex"),
                      flexDirection: sv("row"),
                      flexWrap: sv("wrap"),
                      justifyContent: sv("center"),
                      alignItems: sv("center"),
                      gap: gap(0.75, "rem"),
                      flexGrow: sv(0),
                      flexShrink: sv(0),
                      maxWidth: size(100, "%"),
                      minWidth: [
                        { value: { value: 100, unit: "%" } },
                        {
                          value: { value: 24, unit: "rem" },
                          breakpoint: ["md"],
                        },
                      ],
                    },
                  ),
                ],
                {
                  display: sv("flex"),
                  flexDirection: sv("row"),
                  flexWrap: sv("wrap"),
                  justifyContent: sv("center"),
                  alignItems: sv("center"),
                  gap: gap(1),
                  width: size(100, "%"),
                },
              ),
            ],
            undefined,
            { padding: pad(0, 0, 0, 0), backgroundColor: sv("transparent") },
          ),
        ],
        {
          backgroundColor: sv(C.muted),
          width: size(100, "%"),
          padding: sectionPad,
        },
      ),
      "ai",
    ),
  );
}

function insightsBand(input: EditorialHomeInput) {
  const insights = input.insights;
  return withEntrance(
    pageWidth(
      [
        centeredCopy([
          displayTitle("h2", insights.titleLead, insights.titleEm, titleSize),
          text(insights.body, {
            color: sv(C.mutedFg),
            fontSize: size(1.02),
            textAlign: sv("center"),
            maxWidth: size(40, "rem"),
          }),
        ]),
        grid(
          insights.opportunities.map((item) =>
            container(
              [
                heading("h3", item.title, {
                  fontSize: size(1.1),
                  fontWeight: sv("500"),
                }),
                text(item.body, {
                  color: sv(C.mutedFg),
                  fontSize: size(0.9),
                  lineHeight: sv({ value: 1.5, unit: "" }),
                }),
              ],
              {
                padding: pad(1.15, 1.15, 1.15, 1.15),
                gap: gap(0.45),
                backgroundColor: sv(C.muted),
                borderRadius: radius(16),
              },
            ),
          ),
          "repeat(2, minmax(0, 1fr))",
          {
            gridTemplateColumns: [
              { value: "1fr" },
              { value: "repeat(2, minmax(0, 1fr))", breakpoint: ["md"] },
            ],
            gap: gap(0.85),
            width: size(100, "%"),
            alignItems: sv("stretch"),
          },
        ),
        centeredCopy([
          text(insights.controls, {
            textAlign: sv("center"),
            color: sv(C.mutedFg),
            fontSize: size(0.9),
          }),
          textLink(insights.linkLabel, insights.href, {
            fontSize: size(0.95),
          }),
        ]),
      ],
      "avo-insights",
    ),
  );
}

function audienceList(input: EditorialHomeInput) {
  return withEntrance(
    pageWidth(
      [
        centeredCopy([
          displayTitle(
            "h2",
            input.audienceTitleLead,
            input.audienceTitleEm,
            titleSize,
          ),
          ...(input.audienceBody
            ? [
                text(input.audienceBody, {
                  color: sv(C.mutedFg),
                  fontSize: size(1.02),
                  lineHeight: sv({ value: 1.55, unit: "" }),
                  textAlign: sv("center"),
                }),
              ]
            : []),
        ]),
        container(
          input.audiences.map((item, index) => {
            const external = /^https?:\/\//.test(item.href);
            return block("Link", {
              props: {
                url: item.href,
                target: external ? "_blank" : "_self",
                children: [
                  inlineText(item.title, {
                    fontSize: size(1.05),
                    fontWeight: sv("500"),
                  }),
                  text(item.body, {
                    color: sv(C.mutedFg),
                    fontSize: size(0.9),
                    lineHeight: sv({ value: 1.45, unit: "" }),
                  }),
                ],
              },
              style: {
                display: sv("flex"),
                flexDirection: sv("column"),
                gap: gap(0.25),
                padding: pad(1, 0, 1, 0),
                borderStyle: sv("solid"),
                borderColor: sv(C.border),
                borderWidth: [
                  {
                    value: {
                      top: { value: index === 0 ? 1 : 0, unit: "px" },
                      right: { value: 0, unit: "px" },
                      bottom: { value: 1, unit: "px" },
                      left: { value: 0, unit: "px" },
                    },
                  },
                ],
                textDecoration: sv("none"),
                color: sv(C.foreground),
                width: size(100, "%"),
                ...tilt(index),
              },
            });
          }),
          { gap: gap(0), width: size(100, "%"), maxWidth: size(72, "rem") },
        ),
      ],
      "use-cases",
    ),
  );
}

function storyBand() {
  return withEntrance(
    container(
      [
        pageWidth(
          [
            grid(
              [
                image(
                  "/assets/photos/vivid-home.png",
                  "VIVID Nail Studio website",
                  {
                    height: [
                      { value: { value: 16, unit: "rem" } },
                      { value: { value: 22, unit: "rem" }, breakpoint: ["md"] },
                    ],
                    objectFit: sv("cover"),
                    objectPosition: [{ value: { x: 50, y: 0 } }],
                    borderRadius: radius(14),
                    borderStyle: sv("solid"),
                    borderWidth: size(1, "px"),
                    borderColor: sv(C.border),
                  },
                ),
                container(
                  [
                    heading("h2", "It started with a nail studio in Raleigh.", {
                      fontSize: titleSize,
                      fontWeight: sv("500"),
                      letterSpacing: sv({ value: -0.04, unit: "rem" }),
                      lineHeight: sv({ value: 1.12, unit: "" }),
                      textAlign: sv("left"),
                    }),
                    text(
                      "I originally built Hacado for my wife's nail studio. She wanted clients to be able to book appointments without going back and forth in Instagram messages. After a few no-shows, she also needed a way to collect deposits.",
                      {
                        color: sv(C.body),
                        fontSize: size(1),
                        lineHeight: sv({ value: 1.55, unit: "" }),
                      },
                    ),
                    text(
                      "What started as a booking website gradually became the platform she uses to run her studio every day.",
                      {
                        color: sv(C.body),
                        fontSize: size(1),
                        lineHeight: sv({ value: 1.55, unit: "" }),
                      },
                    ),
                    container(
                      [
                        inlineText("Dmytro Bondarchuk", {
                          fontWeight: sv("500"),
                        }),
                        inlineText("Founder of Hacado", {
                          fontSize: size(0.875),
                          color: sv(C.mutedFg),
                        }),
                      ],
                      { gap: gap(0.1) },
                    ),
                    inlineContainer(
                      [
                        textLink(
                          "Visit VIVID Nail Studio ↗",
                          "https://vividnail.studio",
                          { fontSize: size(0.9) },
                        ),
                        textLink("Our story", "/about", {
                          fontSize: size(0.9),
                        }),
                      ],
                      { gap: gap(1.1), flexWrap: sv("wrap") },
                    ),
                  ],
                  { gap: gap(0.85), alignItems: sv("flex-start") },
                ),
              ],
              "1.05fr 1fr",
              {
                gap: gap(1.75),
                width: size(100, "%"),
                alignItems: sv("center"),
                gridTemplateColumns: [
                  { value: "1fr" },
                  { value: "1.05fr 1fr", breakpoint: ["md"] },
                ],
              },
            ),
          ],
          undefined,
          { padding: pad(0, 0, 0, 0), backgroundColor: sv("transparent") },
        ),
      ],
      {
        backgroundColor: sv(C.secondary),
        width: size(100, "%"),
        padding: sectionPad,
      },
    ),
  );
}

function planCard(plan: EditorialHomeInput["plans"][number]) {
  const children: unknown[] = [
    inlineText(plan.badge ?? plan.subtitle, {
      fontSize: size(0.75),
      fontWeight: sv(plan.badge ? "500" : "400"),
      color: sv(plan.badge ? C.brand : C.mutedFg),
    }),
    heading("h3", plan.name, { fontSize: size(1.25), fontWeight: sv("500") }),
    container(
      [
        heading("h2", plan.price, {
          fontSize: size(2.4),
          fontWeight: sv("500"),
          letterSpacing: sv({ value: -0.04, unit: "rem" }),
        }),
        inlineText(plan.period, {
          fontSize: size(0.875),
          color: sv(C.mutedFg),
        }),
      ],
      {
        display: sv("flex"),
        flexDirection: sv("row"),
        alignItems: sv("flex-end"),
        gap: gap(0.35),
      },
    ),
  ];
  if (plan.footnote) {
    children.push(
      text(plan.footnote, { color: sv(C.mutedFg), fontSize: size(0.875) }),
    );
  }
  if (plan.includes) {
    children.push(
      text(plan.includes, { fontWeight: sv("500"), fontSize: size(0.875) }),
    );
  }
  children.push(
    container(
      plan.benefits.map((benefit) =>
        inlineContainer(
          [checkMark(0.85), inlineText(benefit, { fontSize: size(0.8125) })],
          { gap: gap(0.45), alignItems: sv("flex-start") },
        ),
      ),
      { gap: gap(0.4), flexGrow: sv(1) },
    ),
    button(
      plan.cta,
      plan.href,
      plan.featured ? "primary" : "outline",
      undefined,
      {
        width: size(100, "%"),
      },
    ),
  );
  const index = [...plan.name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return container(children, {
    gap: gap(0.4),
    padding: pad(1.25, 1.25, 1.25, 1.25),
    backgroundColor: sv(plan.featured ? C.muted : C.card),
    borderStyle: sv("solid"),
    borderWidth: size(plan.featured ? 2 : 1, "px"),
    borderColor: sv(plan.featured ? C.primary : C.border),
    borderRadius: radius(16),
    height: size(100, "%"),
    alignItems: sv("flex-start"),
    textAlign: sv("left"),
    ...tilt(index),
  });
}

function closing(input: EditorialHomeInput) {
  return withEntrance(
    withId(
      container(
        [
          pageWidth(
            [
              centeredCopy([
                heading(
                  "h2",
                  `${input.ctaTitleLead} ${input.ctaTitleEm}`.trim(),
                  {
                    fontSize: titleSize,
                    fontWeight: sv("500"),
                    letterSpacing: sv({ value: -0.04, unit: "rem" }),
                    lineHeight: sv({ value: 1.12, unit: "" }),
                    textAlign: sv("center"),
                    color: sv(C.foreground),
                  },
                ),
                text(input.ctaBody, {
                  color: sv(C.mutedFg),
                  fontSize: size(1.02),
                  textAlign: sv("center"),
                }),
                button(input.ctaLabel, input.signupUrl, "primary", undefined, {
                  minHeight: size(2.75, "rem"),
                  padding: pad(0.7, 1.25, 0.7, 1.25),
                }),
              ]),
            ],
            undefined,
            { padding: pad(0, 0, 0, 0), backgroundColor: sv("transparent") },
          ),
        ],
        {
          backgroundColor: sv(C.muted),
          width: size(100, "%"),
          padding: sectionPad,
        },
      ),
      "start",
    ),
  );
}

function migrationBand(input: EditorialHomeInput) {
  return withEntrance(
    withId(
      pageWidth([
        centeredCopy([
          displayTitle(
            "h2",
            input.compareTitleLead,
            input.compareTitleEm,
            titleSize,
          ),
          text(input.compareBody, {
            color: sv(C.mutedFg),
            fontSize: size(1.02),
            lineHeight: sv({ value: 1.55, unit: "" }),
            textAlign: sv("center"),
            maxWidth: size(40, "rem"),
          }),
          inlineContainer(
            [
              textLink("See how switching works", "/migrate-from-fresha", {
                fontSize: size(0.95),
              }),
              textLink("Compare booking platforms", input.compareHref, {
                fontSize: size(0.95),
              }),
            ],
            {
              gap: gap(1.25),
              flexWrap: sv("wrap"),
              justifyContent: sv("center"),
            },
          ),
        ]),
      ]),
      "compare",
    ),
  );
}

export function buildEditorialHome(input: EditorialHomeInput) {
  const before = [
    homeHero(input),
    demo(),
    trust(input),
    withEntrance(
      pageWidth([stepRail(input.steps)], undefined, {
        padding: [
          ...pad(1.5, 1.25, 2.25, 1.25),
          {
            value: {
              top: { value: 1.75, unit: "rem" },
              right: { value: 1.5, unit: "rem" },
              bottom: { value: 3, unit: "rem" },
              left: { value: 1.5, unit: "rem" },
            },
            breakpoint: ["md"],
          },
        ],
      }),
    ),
    templateShowcase(input),
    discoverBand(input),
    aiBand(input),
    insightsBand(input),
    featureSuite(input),
    audienceList(input),
    storyBand(),
    migrationBand(input),
  ];

  const after = [
    withEntrance(
      pageWidth(
        [
          centeredCopy([
            displayTitle(
              "h2",
              input.pricingTitleLead,
              input.pricingTitleEm,
              titleSize,
            ),
            ...(input.pricingBody
              ? [
                  text(input.pricingBody, {
                    color: sv(C.mutedFg),
                    fontSize: size(1.02),
                    lineHeight: sv({ value: 1.55, unit: "" }),
                    textAlign: sv("center"),
                    maxWidth: size(40, "rem"),
                  }),
                ]
              : []),
          ]),
          grid(
            input.plans.map((plan) => planCard(plan)),
            "repeat(3, minmax(0, 1fr))",
            {
              gap: gap(0.75),
              width: size(100, "%"),
              alignItems: sv("stretch"),
              gridTemplateColumns: [
                { value: "1fr" },
                { value: "repeat(3, minmax(0, 1fr))", breakpoint: ["lg"] },
              ],
            },
          ),
          textLink("Compare plans", input.pricingDetailsHref, {
            fontSize: size(0.95),
          }),
        ],
        "pricing",
      ),
    ),
    withEntrance(
      pageWidth(
        [
          centeredCopy([
            displayTitle("h2", input.faqTitleLead, input.faqTitleEm, titleSize),
          ]),
          accordion(input.faqs),
        ],
        "questions",
        { alignItems: sv("stretch") },
      ),
    ),
    closing(input),
  ];

  return { before, after };
}
