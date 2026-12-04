/** Home page. */
import { buildEditorialHome, comparisonTable, pageDoc } from "../blocks";
import {
  audienceCards,
  competitorColumns,
  competitorRows,
  featuredFeatures,
  featureGroups,
  homeFaqs,
  integrations,
  plans,
  SIGNUP_URL,
  site,
  stepsHome,
  TEMPLATE_PREVIEWS_URL,
  testimonial,
} from "../content/site";
import { keywords } from "./shared";

const trustNames = [
  "Google Calendar",
  "Outlook",
  "Zoom",
  "Square",
  "Stripe",
  "PayPal",
];

const productLead = ["website-builder", "appointments", "scheduling"];

const productFeatures = [...featuredFeatures].sort((a, b) => {
  const rank = (slug: string) => {
    const index = productLead.indexOf(slug);
    return index === -1 ? productLead.length : index;
  };

  const byRank = rank(a.slug) - rank(b.slug);
  if (byRank !== 0) {
    return byRank;
  }

  return featuredFeatures.indexOf(a) - featuredFeatures.indexOf(b);
});

export function homePage() {
  const editorial = buildEditorialHome({
    banner: site.banner,
    eyebrow: "For independent beauty & wellness",
    eyebrowPhrases: [
      "independent studios",
      "nail artists",
      "hair stylists",
      "lash techs",
      "brow artists",
      "tattoo artists",
      "solo practitioners",
      "salon teams",
      "new businesses",
      "wellness pros",
    ],
    titleLead: "Your booking site,",
    titleEm: "fully booked.",
    body: site.heroBody,
    note: site.heroNote,
    industries: site.typewriter,
    signupUrl: SIGNUP_URL,
    integrations: trustNames.flatMap((name) => {
      const item = integrations.find((entry) => entry.name === name);
      return item ? [item] : [];
    }),
    integrationsHref: "/integrations",
    audienceKicker: "Who it's for",
    audienceTitleLead: "Independent beauty",
    audienceTitleEm: "& wellness first.",
    audienceBody:
      "Nail, hair, tattoo, lash, and small studios that want their own branded booking website - not a marketplace listing. Coaches and client businesses are welcome too.",
    audiences: audienceCards.map((card) => ({
      href: card.href,
      title: card.title,
      body: card.caption,
    })),
    featuresKicker: "Product",
    featuresTitleLead: "What Hacado",
    featuresTitleEm: "can do.",
    featuresBody: featureGroups.find((group) => group.id === "core")?.body,
    features: productFeatures.map((feature) => ({
      href: `/features/${feature.slug}`,
      kicker: feature.eyebrow,
      title: feature.title,
      body: feature.summary,
    })),
    templates: {
      kicker: "Templates",
      titleLead: "Try the website",
      titleEm: "before you sign up.",
      body: "Open full demos for nails, hair, spas, and more. Click through pages the way your clients will - then start free with a look you like.",
      href: TEMPLATE_PREVIEWS_URL,
      cta: "Browse website templates",
      images: [
        {
          src: "/assets/templates/photography-home.png",
          alt: "Photography studio website template",
        },
        {
          src: "/assets/templates/salon-floor.png",
          alt: "Salon interior website template",
        },
        {
          src: "/assets/templates/tattoo-home.png",
          alt: "Tattoo studio website template",
        },
        {
          src: "/assets/templates/nails-home.png",
          alt: "Nail studio website template",
        },
        {
          src: "/assets/templates/salon-home.png",
          alt: "Hair studio website template",
        },
        {
          src: "/assets/templates/spa-home.png",
          alt: "Spa website template",
        },
        {
          src: "/assets/templates/nails-set.png",
          alt: "Nail appointment website template",
        },
      ],
    },
    ai: {
      kicker: "Avo",
      titleLead: "Describe the page.",
      titleEm: "Avo builds it.",
      body: "Ask Avo in chat for a website page, an email, an SMS, or a gift card. Avo writes it into the editor, and you keep editing. Drag and drop still works when you want full control.",
      bullets: [
        {
          href: "/features/website-builder",
          title: "Website pages",
          body: "Ask for a services page, gallery, or FAQ. Avo builds it, then you tweak layout and copy.",
        },
        {
          href: "/features/notifications",
          title: "Email templates",
          body: "Avo writes confirmations, reminders, and aftercare with the placeholders you already use.",
        },
        {
          href: "/features/notifications",
          title: "SMS and one-off messages",
          body: "Avo writes texts and outbound sends from communications - no blank box to stare at.",
        },
        {
          href: "/features/gift-cards",
          title: "Gift cards",
          body: "Describe the card. Avo lays it out in Gift Card Studio, and you save it when it looks right.",
        },
      ],
      signupUrl: SIGNUP_URL,
      signupLabel: "Try Avo on Free",
      secondaryLinks: [
        { href: "/features/website-builder", label: "Website builder" },
        { href: "/features/notifications", label: "Email & SMS" },
        { href: "/features/gift-cards", label: "Gift cards" },
      ],
    },
    stepsKicker: "How it works",
    stepsTitleLead: "Live",
    stepsTitleEm: "in minutes.",
    steps: stepsHome,
    storiesKicker: "Customers",
    storiesTitleLead: "What our",
    storiesTitleEm: "customers say.",
    testimonial,
    compareKicker: "Compare",
    compareTitleLead: "Keep your clients.",
    compareTitleEm: "Skip the marketplace.",
    compareBody:
      "Leaving Fresha, Booksy, or Vagaro? Or stuck on a Square booking page / Calendly link? Read the opinionated side-by-sides.",
    compareHref: "/compare",
    compareTable: comparisonTable({
      cornerHeader: "Capability",
      columns: [...competitorColumns],
      rows: competitorRows,
      highlightCol: 0,
      checkmarks: true,
    }),
    pricingKicker: "Pricing",
    pricingTitleLead: "Start free.",
    pricingTitleEm: "Grow when the book fills.",
    plans: plans.map((plan) => ({
      ...plan,
      href: SIGNUP_URL,
    })),
    pricingDetailsHref: "/pricing",
    faqKicker: "FAQ",
    faqTitleLead: "Questions,",
    faqTitleEm: "answered.",
    faqs: homeFaqs,
    ctaKicker: "Get started",
    ctaTitleLead: "Ready to run bookings",
    ctaTitleEm: "on your own site?",
    ctaBody:
      "Create an account, pick your plan, and go live. Cancel anytime from billing settings.",
    ctaLabel: "Start for free",
  });

  return pageDoc({
    title: "Home",
    slug: "home",
    description: `${site.tagline} ${site.heroBody}`,
    keywords: keywords("scheduling software", "booking website"),
    children: [...editorial.before, ...editorial.after],
  });
}
