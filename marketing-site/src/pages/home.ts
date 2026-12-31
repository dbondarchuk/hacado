/** Home page. */
import {
  aboveHeaderAnnouncement,
  buildEditorialHome,
  comparisonTable,
  pageDoc,
  relatedLinks,
  section,
  sectionIntro,
} from "../blocks";
import { BOOKING_SITE_IMAGE } from "../content/assets";
import {
  audienceCards,
  competitorColumns,
  competitorRows,
  DOCS_URL,
  featuredFeatures,
  homeFaqs,
  integrations,
  plans,
  SIGNUP_URL,
  site,
  stepsHome,
  TEMPLATE_PREVIEWS_URL,
  testimonial,
} from "../content/site";
import { faqJsonLd, siteJsonLd, softwareApplicationJsonLd } from "./json-ld";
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
    titleLead: "A booking website",
    titleEm: "with your name on it.",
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
    audienceTitleLead: "Built for independent",
    audienceTitleEm: "studios and solo pros.",
    audienceBody:
      "Hacado is built for independent nail, hair, tattoo and lash studios and solo pros. Coaches and other appointment-based businesses use it too.",
    audiences: audienceCards.map((card) => ({
      href: card.href,
      title: card.title,
      body: card.caption,
    })),
    featuresKicker: "Product",
    featuresTitleLead: "What's",
    featuresTitleEm: "inside.",
    featuresBody:
      "Calendar, payments, reminders, gift cards, and tools for your team and clients. Open a feature for the details.",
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
      body: "This is the public site, not a booking widget. Open full demos for nails, hair, spas, and more. Click through pages the way your clients will.",
      href: TEMPLATE_PREVIEWS_URL,
      cta: "Browse website templates",
      images: [
        {
          src: BOOKING_SITE_IMAGE,
          alt: "Photography studio website template",
        },
        {
          src: "/assets/templates/salon-b-home-v2.png",
          alt: "Editorial hair salon website template",
        },
        {
          src: "/assets/templates/tattoo-c-home-v3.png",
          alt: "Tattoo studio website template",
        },
        {
          src: "/assets/templates/nails-b-home-v2.png",
          alt: "Nail studio website template",
        },
        {
          src: "/assets/templates/salon-c-home-v3.png",
          alt: "Hair studio website template",
        },
        {
          src: "/assets/templates/spa-b-home-v3.png",
          alt: "Spa website template",
        },
        {
          src: "/assets/templates/nails-d-home-v3.png",
          alt: "Nail appointment website template",
        },
      ],
    },
    discover: {
      titleLead: "Built to be found.",
      titleEm: "By people, Google, and ChatGPT.",
      body: "Most booking tools give you a link. Hacado gives you a website, then tells assistants and search engines who you are - without a developer or snippets to maintain.",
      href: "/features/website-builder",
      linkLabel: "See the website builder",
      points: [
        {
          href: "/features/website-builder",
          title: "A real website",
          body: "Templates, drag and drop, or ask Avo. Services, gallery, FAQ, and booking stay on your brand.",
        },
        {
          href: "/features/website-builder",
          title: "Google search",
          body: "Automatic structured data describes your pages and services so Google can understand the business.",
        },
        {
          href: "/features/website-builder",
          title: "ChatGPT, Claude, and Gemini",
          body: "Automatic AI Discovery publishes a plain-language summary of your pages, services, and team that these assistants can read.",
        },
      ],
    },
    ai: {
      kicker: "Avo",
      titleLead: "Build with Avo.",
      titleEm: "See what needs attention.",
      body: "Ask Avo for a website page, an email, an SMS, or a gift card, then keep editing. Avo Insights also checks your business for open slots, outstanding balances, and upcoming occasions. Review what it found and choose your next step.",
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
          body: "Ask Avo for a card design, then edit it in Gift Card Studio and save when it looks right.",
        },
      ],
      signupUrl: SIGNUP_URL,
      signupLabel: "Try Avo on Free",
      secondaryLinks: [
        { href: "#avo-insights", label: "Avo Insights" },
        { href: "/features/website-builder", label: "Website builder" },
        { href: "/features/notifications", label: "Email & SMS" },
        { href: "/features/gift-cards", label: "Gift cards" },
      ],
    },
    insights: {
      titleLead: "Avo Insights.",
      titleEm: "From opportunity to draft.",
      body: "Open slots, clients who may be ready to return, outstanding balances, and upcoming occasions in one dashboard feed. Avo checks your business in the background so you can review the opportunity and choose your next step.",
      opportunities: [
        {
          title: "Gaps in tomorrow's calendar",
          body: "Spot open time before the day starts. With Waitlist connected, review matching requests and approve an offer through your existing rules.",
        },
        {
          title: "Clients ready for a follow-up",
          body: "See who may be due to return, whose birthday is coming up, or which package is nearing renewal. Use the visit history to plan a personal follow-up.",
        },
        {
          title: "Balances that need attention",
          body: "Review the appointment and remaining balance, then prepare an email reminder. Hacado checks the balance and recipient again before delivery.",
        },
        {
          title: "Seasonal work, planned early",
          body: "Choose occasions and how early to prepare. Draft landing pages, email templates, website banners, and social captions before the date arrives.",
        },
      ],
      steps: [
        {
          title: "Review what Avo found",
          body: "Check the names, dates, amounts, and related records. Discuss the insight with Avo when you want help deciding what to do.",
        },
        {
          title: "Prepare the materials",
          body: "Choose your drafts and add a brief. Preparation runs in the background, so you can keep working and return when it is ready.",
        },
        {
          title: "Choose what happens next",
          body: "Save a draft, finish editing, or approve an available action. You review before publishing or sending; promotional emails stay as templates.",
        },
      ],
      controls:
        "Work on an insight now, snooze it until tomorrow morning, or dismiss it from your feed. Mark it resolved for the team once it is handled.",
      availability:
        "Available insights and materials depend on your plan, permissions, and connected apps.",
      href: `${DOCS_URL}/docs/avo/insights`,
      linkLabel: "Read the Avo Insights guide",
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
    compareTitleLead: "Leaving Fresha,",
    compareTitleEm: "Booksy or Vagaro?",
    compareBody:
      "Or tired of a Square booking page or a Calendly link? Here's how Hacado compares.",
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
    pricingTitleEm: "Upgrade when you need payments or your own domain.",
    plans: plans.map((plan) => ({
      ...plan,
      href: SIGNUP_URL,
    })),
    pricingDetailsHref: "/pricing",
    faqKicker: "FAQ",
    faqTitleLead: "Common",
    faqTitleEm: "questions.",
    faqs: homeFaqs,
    ctaKicker: "Get started",
    ctaTitleLead: "Create your",
    ctaTitleEm: "booking site.",
    ctaBody:
      "It's free to start, and you can cancel any time from billing settings.",
    ctaLabel: "Start for free",
  });

  return pageDoc({
    title: "Hacado - Booking Website Builder for Salons & Studios",
    slug: "home",
    description: `${site.tagline} ${site.heroBody}`,
    keywords: keywords(
      "scheduling software",
      "booking website",
      "ChatGPT",
      "Google search",
    ),
    doNotCombine: {
      title: true,
    },
    children: [
      aboveHeaderAnnouncement(
        "New: Google Business Profile integration",
        "/integrations/google-business-profile",
      ),
      siteJsonLd(),
      softwareApplicationJsonLd(),
      faqJsonLd(homeFaqs),
      ...editorial.before,
      section([
        sectionIntro({
          title: "Compare booking software",
          body: "Review pricing, fees, and which platform fits your business.",
        }),
        relatedLinks([
          { label: "Hacado vs StyleSeat", href: "/compare/styleseat" },
          { label: "Hacado vs Boulevard", href: "/compare/boulevard" },
          { label: "Hacado vs SQUIRE", href: "/compare/squire" },
          { label: "Hacado vs GlossGenius", href: "/compare/glossgenius" },
        ]),
      ]),
      ...editorial.after,
    ],
  });
}
