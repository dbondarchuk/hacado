/** Pricing, integrations, company, legal, 404. */
import {
  accordion,
  bulletRow,
  button,
  C,
  cardLink,
  comparisonTable,
  container,
  creamCard,
  ctaBand,
  DOCS_URL,
  featuresShowcase,
  formsForm,
  gap,
  GITHUB_ISSUES_URL,
  grid,
  heading,
  icon,
  image,
  inlineText,
  integrationFeatureItem,
  link,
  pad,
  pageDoc,
  pageHero,
  planCard,
  radius,
  redirect,
  relatedLinks,
  section,
  sectionIntro,
  size,
  SIGNUP_URL as START,
  SUPPORT_EMAIL,
  sv,
  text,
  texts,
} from "../blocks";
import { integrationGroups } from "../content/integrations";
import {
  privacySections,
  privacyUpdated,
  smsPolicySections,
  smsPolicyUpdated,
  termsSections,
  termsUpdated,
  type LegalSection,
} from "../content/legal";
import {
  aboutAudiences,
  planComparisonRows,
  plans,
  pricingFaqs,
} from "../content/site";
import { faqJsonLd } from "./json-ld";
import { HERO_HEADER_NAME, keywords } from "./shared";

export function pricingPage() {
  return pageDoc({
    title: "Pricing",
    slug: "pricing",
    headerName: HERO_HEADER_NAME,
    description:
      "Every plan includes your own branded booking page. Start free, and move up when you need payments or a team.",
    keywords: keywords("pricing", "free", "solo", "studio"),
    children: [
      pageHero({
        eyebrow: "Pricing",
        title: "Every plan includes your own branded booking page",
        body: "Start free, move up when you need payments or a team. You can change plans whenever you like.",
        image: "/assets/photos/desk-planner.jpg",
        overlay: true,
      }),
      section([
        grid(
          plans.map((p) =>
            planCard({
              name: p.name,
              subtitle: p.subtitle,
              price: p.price,
              period: p.period,
              footnote: p.footnote,
              badge: p.badge,
              cta: p.cta,
              featured: p.featured,
              includes: p.includes,
              benefits: p.benefits,
            }),
          ),
          "repeat(3, minmax(0, 1fr))",
          { gap: gap(0.875), overflow: sv("visible") },
        ),
      ]),
      section([
        sectionIntro({ title: "Plan comparison" }),
        comparisonTable({
          cornerHeader: "",
          columns: ["Free", "Solo", "Studio"],
          rows: planComparisonRows.map((r) => ({
            feature: r.feature,
            cells: [r.free, r.solo, r.studio],
          })),
          highlightCol: 1,
          highlightLabel: "Recommended",
          variant: "plans",
        }),
      ]),
      section([
        sectionIntro({ title: "Billing FAQ" }),
        accordion(pricingFaqs),
        faqJsonLd(pricingFaqs),
      ]),
      ctaBand(
        "You can cancel at any time",
        "There's no contract. Card fees go to Stripe, Square or PayPal, and Hacado has no commission.",
      ),
    ],
  });
}

export function integrationsPage() {
  return pageDoc({
    title: "Integrations",
    slug: "integrations",
    headerName: HERO_HEADER_NAME,
    description:
      "Calendars, video, payments, Instagram, Google Business Profile, Google Analytics, email, SMS, webhooks, and CardDAV contacts. Turn on only what you need from the app store.",
    keywords: keywords(
      "integrations",
      "Google Calendar",
      "Google Business Profile",
      "Google Analytics",
      "Instagram",
      "Stripe",
      "Zoom",
      "Resend",
    ),
    children: [
      pageHero({
        eyebrow: "Integrations",
        title: "Calendars, video, money, Maps, and analytics - already connected",
        body: "Turn on only what you need from the app store. Click a card for what it does, why you would use it, and how to connect. ICS is an import for busy time - not an export of your book.",
        image: "/assets/photos/admin-calendar.png",
        overlay: true,
      }),
      ...integrationGroups.map((g) =>
        section([
          sectionIntro({ title: g.title, body: g.intro }),
          featuresShowcase(g.items.map(integrationFeatureItem), {
            transparentIcon: true,
            maxColumns: g.maxColumns,
          }),
        ]),
      ),
      section([
        sectionIntro({
          title: "Deep-dive pages",
          body: "More detail on the connections people ask about most.",
        }),
        relatedLinks([
          {
            label: "Google Calendar booking website",
            href: "/integrations/google-calendar",
          },
          {
            label: "Outlook / Microsoft 365 booking",
            href: "/integrations/outlook",
          },
          { label: "Stripe for appointments", href: "/integrations/stripe" },
          { label: "Zoom on your booking site", href: "/integrations/zoom" },
          {
            label: "SMS & email notifications",
            href: "/integrations/sms-notifications",
          },
          {
            label: "Google Analytics 4",
            href: "/integrations/google-analytics",
          },
          {
            label: "Google Business Profile",
            href: "/integrations/google-business-profile",
          },
        ]),
      ]),
      ctaBand(
        "Connect on day one",
        "Google Calendar, Google Business Profile, and Google Analytics take a couple of clicks after signup. CalDAV and ICS import are in the same store.",
      ),
    ],
  });
}

export function aboutPage() {
  return pageDoc({
    title: "About",
    slug: "about",
    headerName: HERO_HEADER_NAME,
    description: "Booking software for people who sell their time.",
    keywords: keywords("about", "story"),
    children: [
      pageHero({
        eyebrow: "About",
        title: "Booking software for people who sell their time",
        body: "I built Hacado so you don't have to patch together a website, a scheduler, a way to get paid and a reminder app. It works for studios, solo practices, lessons and small teams.",
        image: "/assets/photos/salon-daylight.jpg",
        overlay: true,
      }),
      section([
        grid(
          [
            container(
              [
                image(
                  "/assets/photos/manicure-lamp.jpg",
                  "A manicure in a small studio",
                ),
                text(
                  "A typical manicure. This is not a photo of our first studio.",
                  {
                    color: sv(C.mutedFg),
                    fontSize: size(0.8125),
                  },
                ),
              ],
              { gap: sv({ value: 0.5, unit: "rem" }) },
            ),
            container(
              [
                inlineText("Why we started", {
                  fontWeight: sv("500"),
                  fontSize: size(0.875),
                  color: sv(C.mutedFg),
                }),
                heading("h2", "It began with one nail studio", {
                  fontSize: sv({ value: 1.875, unit: "rem" }),
                  textAlign: sv("left"),
                  fontWeight: sv("500"),
                }),
                texts(
                  [
                    "I started Hacado because my wife opened her own nail studio and needed a website, a booking system, and tools she could actually shape - not a generic link and a pile of apps.",
                    "It grew from a very small project that simply took her calendar and showed available times to people. Then the business asked for more, so the product did too: deposits when people started not showing up; a website builder when there was real content to publish; cancellation and reschedule flows - policies, refunds, deposit forfeiture - when people started canceling and moving appointments.",
                    "Hacado started in a nail studio, but anyone who sells time has the same problems: a public page, a calendar that's right, reminders for clients, rules for money, and a client list that's actually yours.",
                  ],
                  { color: sv(C.mutedFg) },
                ),
              ],
              { gap: sv({ value: 0.75, unit: "rem" }) },
            ),
          ],
          "repeat(2, minmax(0, 1fr))",
          { alignItems: sv("flex-start") },
        ),
      ]),
      section([
        sectionIntro({
          title: "Who we build for",
          body: "Our first customer was a nail studio, and chairs and fills are still what I think about most. Coaches, clinics, tutors, teams and people starting without a website use it too. If your work runs on appointments, it should fit.",
        }),
        grid(
          aboutAudiences.map((a, i) =>
            cardLink({ href: a.href, title: a.title, body: a.body, index: i }),
          ),
          "repeat(3, minmax(0, 1fr))",
        ),
      ]),
      ctaBand(
        "Come build your book",
        "Free to start. We would rather you try it on a real week, not a demo that never books.",
      ),
    ],
  });
}

export function supportPage() {
  const channels = [
    {
      title: "Create a support case",
      body: "Open a GitHub issue so we can track your request and follow up until it is resolved.",
      href: GITHUB_ISSUES_URL,
      cta: "Open GitHub Issues",
      icon: "github",
    },
    {
      title: "Email support",
      body: "Reach the team directly. Include your workspace name and a brief summary of what you need.",
      href: `mailto:${SUPPORT_EMAIL}`,
      cta: SUPPORT_EMAIL,
      icon: "mail",
    },
    {
      title: "Knowledge base",
      body: "Browse product documentation for setup guides, integrations, apps, and day-to-day use.",
      href: DOCS_URL,
      cta: "Go to Docs",
      icon: "book-open",
    },
  ];

  return pageDoc({
    title: "Support",
    slug: "support",
    headerName: HERO_HEADER_NAME,
    description:
      "Hours, first-response targets, and the channels we monitor. GitHub Issues, email, and docs.",
    keywords: keywords("support", "help"),
    children: [
      pageHero({
        eyebrow: "Support",
        title: "Support",
        body: "Hacado is built for busy teams who depend on scheduling every day. You deserve a dependable way to reach us when something blocks you. Below you’ll find our hours, targets for first responses, and the channels we monitor.",
        image: "/assets/photos/desk-planner.jpg",
        overlay: true,
      }),
      section([
        grid(
          channels.map((c, i) =>
            creamCard(
              [
                icon(c.icon, {
                  width: sv({ value: 1.5, unit: "rem" }),
                  height: sv({ value: 1.5, unit: "rem" }),
                }),
                heading("h3", c.title, {
                  fontSize: sv({ value: 1.5, unit: "rem" }),
                  fontWeight: sv("500"),
                }),
                text(c.body, { color: sv(C.mutedFg) }),
                link(`${c.cta} →`, c.href, {
                  color: sv(C.foreground),
                  fontWeight: sv("600"),
                }),
              ],
              i,
            ),
          ),
          "repeat(3, minmax(0, 1fr))",
        ),
      ]),
      section([
        heading("h2", "Hours of operation", {
          fontSize: sv({ value: 1.5, unit: "rem" }),
        }),
        text(
          "Support is staffed Monday through Friday, 9:00 a.m. to 6:00 p.m. Eastern Time (US), excluding major US holidays. Automated systems (sign-up, billing, confirmations) continue to operate at all times.",
          { color: sv(C.mutedFg) },
        ),
        heading("h2", "Response times", {
          fontSize: sv({ value: 1.5, unit: "rem" }),
        }),
        texts(
          [
            `For tickets sent through GitHub Issues or ${SUPPORT_EMAIL} during support hours above, our target is an initial reply within one business day (same calendar day whenever practicable). Messages received outside those hours roll to the next business morning. Severity-1 outages (the service is broadly unavailable or data at risk) are prioritized ahead of routine questions - describe the impact in your subject line so we can triage quickly.`,
            "This describes the response window you should plan for a first acknowledgment and initial guidance. Complex bugs or feature work may take longer to fully resolve after we reply.",
          ],
          { color: sv(C.mutedFg) },
        ),
        heading("h2", "Phone support", {
          fontSize: sv({ value: 1.5, unit: "rem" }),
        }),
        text(
          "We do not publish a telephone support line at this time. Email and GitHub Issues give us enough context - including screenshots and logs when needed - to help you faster without keeping you on hold.",
          { color: sv(C.mutedFg) },
        ),
      ]),
    ],
  });
}

export function contactPage() {
  return pageDoc({
    title: "Contact",
    slug: "contact",
    headerName: HERO_HEADER_NAME,
    description:
      "Send Hacado a message. We reply by email. For how-tos, see Support or the docs.",
    keywords: keywords("contact", "support"),
    children: [
      pageHero({
        eyebrow: "Contact",
        title: "Send us a message",
        body: "Product, billing, or account questions - fill out the form and we'll reply by email.",
        image: "/assets/photos/phone-outdoors.jpg",
        overlay: true,
      }),
      section(
        [
          container(
            [
              formsForm({
                formId: "6aa80543feb05d070305eff2",
                formsAppId: "6aa8050efeb05d070305eff1",
              }),
            ],
            {
              width: size(100, "%"),
              maxWidth: size(28, "rem"),
              backgroundColor: sv(C.card),
              borderStyle: sv("solid"),
              borderWidth: size(1, "px"),
              borderColor: sv(C.border),
              borderRadius: radius(16),
              padding: pad(0.5, 0.5, 0.5, 0.5),
            },
          ),
          container(
            [
              button("Support", "/support", "outline"),
              button("Docs", DOCS_URL, "outline"),
              button("Create an account", START, "brand"),
            ],
            {
              display: sv("flex"),
              flexDirection: [
                { value: "column" },
                { value: "row", breakpoint: ["sm"] },
              ],
              justifyContent: sv("center"),
              alignItems: sv("center"),
              flexWrap: sv("wrap"),
              gap: gap(0.75),
              width: size(100, "%"),
            },
          ),
        ],
        {
          alignItems: sv("center"),
          gap: gap(2),
        },
      ),
    ],
  });
}

function legalArticle(updated: string, sections: LegalSection[]) {
  return section([
    text(`Last updated ${updated}`, {
      color: sv(C.mutedFg),
      fontSize: sv({ value: 0.875, unit: "rem" }),
    }),
    ...sections.flatMap((s) => {
      const blocks = [
        heading("h2", s.title, { fontSize: sv({ value: 1.5, unit: "rem" }) }),
        texts(s.paragraphs, { color: sv(C.mutedFg) }),
      ];
      if (s.bullets?.length) {
        blocks.push(
          container(
            s.bullets.map((b) => bulletRow(b)),
            { gap: sv({ value: 0.4, unit: "rem" }) },
          ),
        );
      }
      if (s.links?.length) {
        blocks.push(
          container(
            s.links.map((link) => button(link.label, link.href, "outline")),
            { gap: sv({ value: 0.5, unit: "rem" }) },
          ),
        );
      }
      return blocks;
    }),
  ]);
}

const photoCredits: { label: string; href: string }[] = [
  {
    label: "Photo by Giorgio Trovato on Unsplash",
    href: "https://unsplash.com/@giorgiotrovato?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Stefan Lehner on Unsplash",
    href: "https://unsplash.com/@st_lehner?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Helena Lopes on Unsplash",
    href: "https://unsplash.com/@helenalopesph?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Vitaly Gariev on Unsplash",
    href: "https://unsplash.com/@silverkblack?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Land O'Lakes, Inc. on Unsplash",
    href: "https://unsplash.com/@landolakesinc?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Motoki Tonn on Unsplash",
    href: "https://unsplash.com/@motoki?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by UX Indonesia on Unsplash",
    href: "https://unsplash.com/@uxindo?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Swello on Unsplash",
    href: "https://unsplash.com/@getswello?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Paul Hanaoka on Unsplash",
    href: "https://unsplash.com/@plhnk?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Brooke Cagle on Unsplash",
    href: "https://unsplash.com/@brookecagle?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Pedro Nogueira on Unsplash",
    href: "https://unsplash.com/@pdronog?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Rune Enstad on Unsplash",
    href: "https://unsplash.com/@runejohs?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Victor Sirbu on Unsplash",
    href: "https://unsplash.com/@victorsirbu04?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Ionela Mat on Unsplash",
    href: "https://unsplash.com/@ionelaaaaa?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Benyamin Bohlouli on Unsplash",
    href: "https://unsplash.com/@benyamin_bohlouli?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Bradley Andrews on Unsplash",
    href: "https://unsplash.com/@bradleyandroos?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Cherosi on Unsplash",
    href: "https://unsplash.com/@cherosi?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Mille Sanders on Unsplash",
    href: "https://unsplash.com/@millesanders?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Clay Banks on Unsplash",
    href: "https://unsplash.com/@claybanks?utm_source=hacado&utm_medium=referral",
  },
  {
    label: "Photo by Louix Hunter on Pexels",
    href: "https://www.pexels.com/photo/33637444/",
  },
  {
    label: "Photo by Gustavo Fring on Pexels",
    href: "https://www.pexels.com/photo/7446924/",
  },
  {
    label: "Photo by Mayara Caroline Mombelli on Pexels",
    href: "https://www.pexels.com/photo/37023014/",
  },
  {
    label: "Photo by Yan Krukau on Pexels",
    href: "https://www.pexels.com/photo/5793972/",
  },
  {
    label: "Photo by Ivan S on Pexels",
    href: "https://www.pexels.com/photo/7394260/",
  },
  {
    label: "Photo by Banda é o Gera on Pexels",
    href: "https://www.pexels.com/photo/29391092/",
  },
  {
    label: "Photo by Thirdman on Pexels",
    href: "https://www.pexels.com/photo/7181184/",
  },
  {
    label: "Photo by Antoni Shkraba on Pexels",
    href: "https://www.pexels.com/photo/6621020/",
  },
  {
    label: "Photo by George Milton on Pexels",
    href: "https://www.pexels.com/photo/7014919/",
  },
];

export function photoCreditsPage() {
  return pageDoc({
    title: "Photo credits",
    slug: "photo-credits",
    headerName: HERO_HEADER_NAME,
    description:
      "Photographers for the lifestyle photos on this site. Product screenshots are Hacado.",
    keywords: keywords("photo credits", "unsplash", "pexels"),
    children: [
      pageHero({
        eyebrow: "Credits",
        title: "Photo credits",
        body: "Some lifestyle photos on this site are credited below. They are used under the Unsplash and Pexels licenses. Photographers are not endorsing Hacado. Booking, calendar, and gift-card pictures are Hacado screenshots.",
      }),
      section([
        container(
          [
            link(
              "Unsplash",
              "https://unsplash.com/?utm_source=hacado&utm_medium=referral",
            ),
            link("Pexels", "https://www.pexels.com/license/"),
            ...photoCredits.map((credit) => link(credit.label, credit.href)),
          ],
          { gap: sv({ value: 0.5, unit: "rem" }) },
        ),
      ]),
    ],
  });
}

export function privacyPage() {
  return pageDoc({
    title: "Privacy Policy",
    slug: "privacy",
    description:
      "How Hacado collects, uses, and protects personal data for workspace owners and the clients they serve.",
    keywords: keywords("privacy", "gdpr"),
    children: [
      pageHero({
        eyebrow: "Legal",
        title: "Privacy Policy",
        body: "How Hacado collects, uses, and protects personal data for workspace owners and the clients they serve.",
      }),
      legalArticle(privacyUpdated, privacySections),
    ],
  });
}

export function smsPolicyPage() {
  return pageDoc({
    title: "SMS Privacy and Policy",
    slug: "sms-policy",
    description:
      "How Hacado sends appointment texts for a business, what we store, and how to opt out.",
    keywords: keywords("sms", "text messages", "privacy"),
    children: [
      pageHero({
        eyebrow: "Legal",
        title: "SMS Privacy and Policy",
        body: "How Hacado sends appointment texts for a business, what we store, and how to opt out.",
      }),
      legalArticle(smsPolicyUpdated, smsPolicySections),
    ],
  });
}

export function termsPage() {
  return pageDoc({
    title: "Terms of Service",
    slug: "terms",
    description:
      "The agreement that governs your use of Hacado’s scheduling platform, websites, and billing.",
    keywords: keywords("terms", "legal"),
    children: [
      pageHero({
        eyebrow: "Legal",
        title: "Terms of Service",
        body: "The agreement that governs your use of Hacado’s scheduling platform, websites, and billing.",
      }),
      legalArticle(termsUpdated, termsSections),
    ],
  });
}

export function notFoundPage() {
  return pageDoc({
    title: "Page not found",
    slug: "404",
    description: "That URL is not a Hacado marketing page.",
    keywords: keywords("404"),
    children: [
      pageHero({
        title: "Page not found",
        body: "That URL is not on this site.",
        buttons: [button("Back to home", "/", "primary")],
      }),
      ctaBand("Back to the homepage", "Or start a free workspace."),
    ],
  });
}

export function revenueToolsRedirect() {
  return pageDoc({
    title: "Revenue tools",
    slug: "features/revenue-tools",
    description: "Moved to Gift cards.",
    keywords: keywords("gift cards"),
    children: [redirect("/features/gift-cards", true)],
  });
}
