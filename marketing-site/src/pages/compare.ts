/** Compare hub + vendor pages. */
import {
  accordion,
  C,
  cardLink,
  comparePointCard,
  comparisonTable,
  creamCard,
  ctaBand,
  customHtml,
  gap,
  grid,
  heading,
  pageDoc,
  pageHero,
  redirect,
  relatedLinks,
  section,
  sectionIntro,
  spacer,
  sv,
  text,
} from "../blocks";
import { comparePricing } from "../content/compare-pricing";
import {
  compareAlternativeRedirects,
  compareHub,
  comparePages,
  competitorColumns,
  competitorRows,
  otherTools,
} from "../content/site";
import { HERO_HEADER_NAME, keywords } from "./shared";

export function faqJsonLd(faqs: { q: string; a: string }[]) {
  const payload = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  return customHtml(
    `<script type="application/ld+json">${JSON.stringify(payload).replace(/</g, "\\u003c")}</script>`,
  );
}

export function compareHubPage() {
  return pageDoc({
    title: compareHub.seoTitle,
    slug: "compare",
    headerName: HERO_HEADER_NAME,
    description: compareHub.seoDescription,
    keywords: keywords(...compareHub.keywords),
    doNotCombine: { title: true, description: true, keywords: true },
    children: [
      pageHero({
        eyebrow: compareHub.heroEyebrow,
        title: compareHub.heroTitle,
        body: compareHub.heroBody,
        image: "/assets/photos/compare-hub-business-review.jpg",
        overlay: true,
      }),
      section([
        sectionIntro({
          eyebrow: "Keep your clients",
          title: "Leave the marketplace. Keep the clients.",
          body: "Compare Hacado to the tools people search when they want their own brand back.",
        }),
      ]),
      section([
        comparisonTable({
          cornerHeader: "Capability",
          columns: [...competitorColumns],
          rows: competitorRows,
          highlightCol: 0,
          checkmarks: true,
        }),
        text(
          "“Limited” means the capability exists in a thinner form or on higher plans / add-ons. Marketplace tools may charge commissions; Hacado does not run a client directory.",
          { color: sv(C.mutedFg), fontSize: sv({ value: 0.75, unit: "rem" }) },
        ),
      ]),
      section([
        sectionIntro({
          title: "Read a side-by-side",
          body: "Each page is written for people searching for an alternative to that tool.",
        }),
        grid(
          comparePages.map((c, i) =>
            cardLink({
              href: `/compare/${c.slug}`,
              title: c.navLabel,
              index: i,
            }),
          ),
          "repeat(2, minmax(0, 1fr))",
          {
            gridTemplateColumns: [
              { value: "1fr" },
              { value: "repeat(2, minmax(0, 1fr))", breakpoint: ["sm"] },
              { value: "repeat(3, minmax(0, 1fr))", breakpoint: ["lg"] },
            ],
          },
        ),
      ]),
      section([
        sectionIntro({
          eyebrow: "Also in this category",
          title: "Other similar tools",
          body: "We did not build full pages for these - they show up in the same buying decision.",
        }),
        grid(
          otherTools.map((t, i) =>
            creamCard(
              [
                heading("h3", t.name, {
                  fontSize: sv({ value: 1.5, unit: "rem" }),
                  fontWeight: sv("500"),
                }),
                text(t.blurb, { color: sv(C.mutedFg) }),
              ],
              i,
            ),
          ),
          "repeat(3, minmax(0, 1fr))",
        ),
      ]),
      ctaBand("Try Hacado on Free", "No marketplace. Your site, your book."),
    ],
  });
}

export function comparePage(c: (typeof comparePages)[number]) {
  const pricing = comparePricing[c.slug];
  const audienceLink = c.slug === "squire" || c.slug === "styleseat"
    ? { label: "For hair stylists and barbers", href: "/use-cases/hair-stylists" }
    : { label: "For salons and clinics", href: "/use-cases/salons-clinics" };
  const cta = c.cta ?? {
    title: "See Hacado on your services",
    body: "Start free. Compare with your real week, not a spreadsheet.",
  };
  return pageDoc({
    title: c.seoTitle,
    slug: `compare/${c.slug}`,
    headerName: HERO_HEADER_NAME,
    description: c.seoDescription,
    keywords: keywords(...c.keywords),
    doNotCombine: { title: true, description: true, keywords: true },
    children: [
      pageHero({
        eyebrow: c.heroEyebrow,
        title: c.heroTitle,
        body: c.lede,
        image: c.image,
        overlay: true,
      }),
      ...(pricing
        ? [
            section([
              sectionIntro({
                title: `Who should switch from ${c.competitor}?`,
                body: pricing.switchAnswer,
              }),
              text(pricing.stayAnswer),
            ]),
            section([
              sectionIntro({
                title: `Hacado vs ${c.competitor}: 2026 fees`,
                body: "US pricing checked December 28, 2026. Prices and terms can change; confirm before switching.",
              }),
              comparisonTable({
                cornerHeader: "Cost",
                columns: ["Hacado", c.competitor],
                rows: pricing.rows,
                highlightCol: 0,
                checkmarks: true,
              }),
              text(pricing.note),
              relatedLinks([
                { label: "Hacado pricing", href: "/pricing" },
              ]),
            ]),
          ]
        : []),
      section(
        c.points.map((p) =>
          comparePointCard({
            title: p.title,
            hacadoTitle: p.hacadoTitle,
            otherTitle: p.otherTitle,
            hacado: p.hacado,
            other: p.other,
            competitor: c.competitor,
          }),
        ),
        { gap: gap(1.5) },
      ),
      section([
        sectionIntro({
          title: "Explore Hacado",
          body: "See how the website, booking, and payment tools work for your business.",
        }),
        relatedLinks([
          { label: "Booking website builder", href: "/features/website-builder" },
          { label: "Scheduling and availability", href: "/features/scheduling" },
          { label: "Payments and deposits", href: "/features/payments" },
          { label: "Team management", href: "/features/team" },
          ...(pricing ? [audienceLink] : []),
          { label: "Compare all alternatives", href: "/compare" },
          ...(!pricing ? [{ label: "Hacado pricing", href: "/pricing" }] : []),
        ]),
      ]),
      c.related?.length
        ? section([
            sectionIntro({
              title: "If you book clients, not internal meetings",
              body: "Dedicated pages for businesses that outgrew a Calendly link.",
            }),
            relatedLinks(
              c.related.map((r) => ({ label: r.label, href: r.href })),
            ),
          ])
        : spacer(0),
      section([
        sectionIntro({
          title: `Is Hacado a good ${c.competitor} alternative?`,
          body: `Short answers to common questions about Hacado and ${c.competitor}.`,
        }),
        accordion(c.faqs),
        faqJsonLd(c.faqs),
      ]),
      ctaBand(cta.title, cta.body),
    ],
  });
}

export function compareAlternativeRedirectPages() {
  return compareAlternativeRedirects().map((r) =>
    pageDoc({
      title: r.title,
      slug: r.from,
      description: r.description,
      keywords: keywords("alternative"),
      doNotCombine: { title: true, description: true },
      children: [redirect(r.to, true)],
    }),
  );
}
