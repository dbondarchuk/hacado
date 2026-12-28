/** Features hub + feature detail pages. */
import {
  accordion,
  builderAiSection,
  button,
  C,
  cardLink,
  container,
  ctaBand,
  ctaButtonWidth,
  gap,
  grid,
  heading,
  imageCarousel,
  pageDoc,
  pageHero,
  section,
  sectionIntro,
  size,
  statementList,
  step,
  sv,
  templatesBrowseSection,
  text,
  wrapWithLightbox,
} from "../blocks";
import {
  featureGroups,
  features,
  SIGNUP_URL,
  TEMPLATE_PREVIEWS_URL,
} from "../content/site";
import { faqJsonLd } from "./json-ld";
import { HERO_HEADER_NAME, keywords } from "./shared";

export function featuresHubPage() {
  return pageDoc({
    title: "Features",
    slug: "features",
    headerName: HERO_HEADER_NAME,
    description:
      "Website builder, calendar, payments, client messages, gift cards, packages, and team tools. Avo drafts pages and messages; Avo Insights helps you spot business opportunities and prepare your next step.",
    keywords: keywords(
      "features",
      "scheduling",
      "payments",
      "website builder",
      "Avo",
      "Avo Insights",
    ),
    children: [
      pageHero({
        eyebrow: "Features",
        title: "A website, a calendar, payments and reminders in one place",
        body: "Website builder, calendar, appointments, payments, client messages, gift cards, add-ons, discounts, packages, staff and client records. Avo writes pages and messages. Avo Insights helps you spot business opportunities and prepare your next step.",
        image: "/assets/photos/features-hub-calendar-desk.jpg",
        overlay: true,
      }),
      ...featureGroups.flatMap((g) => [
        section([
          sectionIntro({ title: g.title, body: g.body }),
          grid(
            features
              .filter((f) => f.group === g.id)
              .map((f, i) =>
                cardLink({
                  href: `/features/${f.slug}`,
                  title: f.title,
                  body: f.summary,
                  eyebrow: f.eyebrow,
                  image: f.image,
                  index: i,
                }),
              ),
            "repeat(2, minmax(0, 1fr))",
            // {
            //   gridTemplateColumns: [
            //     { value: "1fr" },
            //     ...(features.filter((f) => f.group === g.id).length > 1
            //       ? [{ value: "repeat(2, minmax(0, 1fr))", breakpoint: ["md"] }]
            //       : []),
            //     ...(features.filter((f) => f.group === g.id).length > 2
            //       ? [{ value: "repeat(3, minmax(0, 1fr))", breakpoint: ["lg"] }]
            //       : []),
            //   ],
            // },
          ),
        ]),
      ]),
      ctaBand(
        "See it on your own page",
        "Free plan to publish. Solo when you need payments, gift cards, and a domain. Studio for the team.",
      ),
    ],
  });
}

export function featurePage(f: (typeof features)[number]) {
  const isWebsiteBuilder = f.slug === "website-builder";

  return pageDoc({
    title: f.title,
    slug: `features/${f.slug}`,
    headerName: HERO_HEADER_NAME,
    description: f.description,
    keywords: keywords(f.title, f.eyebrow, f.group),
    children: [
      pageHero({
        eyebrow: f.eyebrow,
        title: f.title,
        body: f.description,
        image: f.gallery[0],
        overlay: true,
        buttons: isWebsiteBuilder
          ? [
              button(
                "Browse website templates",
                TEMPLATE_PREVIEWS_URL,
                "brand",
                undefined,
                { width: ctaButtonWidth },
              ),
              button(
                "Create your booking page",
                SIGNUP_URL,
                "outline",
                C.primaryFg,
                { width: ctaButtonWidth },
              ),
            ]
          : undefined,
      }),
      ...(isWebsiteBuilder
        ? [
            templatesBrowseSection({
              title: "Browse templates - no account needed",
              body: "Walk through ready-made booking sites for your industry. Open a demo, click home, booking, and services like a client would, then start free when you are ready.",
            }),
            builderAiSection(),
          ]
        : []),
      ...(f.slug === "gift-cards"
        ? [
            builderAiSection({
              titleLead: "Ask Avo for a card design,",
              titleEm: "then edit it.",
              body: "In Gift Card Studio, ask Avo for a birthday card, a holiday look, or a quieter studio credit. Avo builds the layout on the canvas. You keep editing, and nothing is saved until you say so. Amount and code stay on the card.",
              bullets: [
                "Generate a design from a short description",
                "Refine, restyle, or simplify the card you already have",
                "Amount and code stay on every draft",
              ],
              ctaLabel: "Start on Solo",
            }),
          ]
        : []),
      ...(f.slug === "notifications"
        ? [
            builderAiSection({
              titleLead: "Ask Avo to draft the message,",
              titleEm: "then make it sound like you.",
              body: "Ask Avo for a confirmation, a night-before reminder, or aftercare. Avo writes the email or the text with your placeholders for time, service, and links. You keep editing before anything sends. Reminders include a manage link so clients cancel or reschedule without texting you.",
              bullets: [
                "Draft confirmations, reminders, and aftercare",
                "Keep the placeholders you already use",
                "Edit in your voice, then save or send",
              ],
            }),
          ]
        : []),
      section(
        [
          heading("h2", f.detailHeadline, {
            fontSize: [
              { value: { value: 2.4, unit: "rem" } },
              { value: { value: 3.5, unit: "rem" }, breakpoint: ["md"] },
            ],
            fontWeight: sv("500"),
            letterSpacing: sv({ value: -0.04, unit: "rem" }),
          }),
          container(
            [
              container([statementList(f.bullets)], {
                flexGrow: sv(1),
                flexShrink: sv(1),
                minWidth: size(0),
                width: size(100, "%"),
              }),
              container(
                [
                  wrapWithLightbox([
                    imageCarousel(
                      f.gallery.length ? f.gallery : [f.image],
                      f.title,
                    ),
                  ]),
                ],
                {
                  flexGrow: sv(1),
                  flexShrink: sv(1),
                  minWidth: size(0),
                  width: size(100, "%"),
                },
              ),
            ],
            {
              display: sv("flex"),
              flexDirection: [
                { value: "column" },
                { value: "row", breakpoint: ["md"] },
              ],
              alignItems: [
                { value: "stretch" },
                { value: "center", breakpoint: ["md"] },
              ],
              gap: gap(2),
              width: size(100, "%"),
            },
          ),
        ],
        { gap: gap(2.5) },
      ),
      ...f.sections.map((sec) =>
        section(
          [
            heading("h2", sec.title, {
              fontSize: sv({ value: 1.875, unit: "rem" }),
            }),
            text(sec.body, { color: sv(C.mutedFg) }),
          ],
          {
            maxWidth: size(72, "rem"),
          },
        ),
      ),
      section([
        sectionIntro({ title: "How you’ll use it" }),
        grid(
          f.steps.map((s, i) =>
            step(String(i + 1).padStart(2, "0"), s.title, s.body),
          ),
          "repeat(3, minmax(0, 1fr))",
        ),
      ]),
      section(
        [sectionIntro({ title: "FAQ" }), accordion(f.faqs), faqJsonLd(f.faqs)],
        {
          maxWidth: size(72, "rem"),
        },
      ),
      ctaBand(f.cta.title, f.cta.body),
    ],
  });
}
