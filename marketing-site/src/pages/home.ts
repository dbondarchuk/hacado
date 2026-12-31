/** Home page. */
import {
  aboveHeaderAnnouncement,
  buildEditorialHome,
  pageDoc,
} from "../blocks";
import { BOOKING_SITE_IMAGE } from "../content/assets";
import {
  audienceCards,
  DOCS_URL,
  homeFaqs,
  homePlans,
  integrations,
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
  "Square",
  "Stripe",
  "PayPal",
  "Zoom",
];

const ADMIN_PREVIEWS = TEMPLATE_PREVIEWS_URL;

export function homePage() {
  const editorial = buildEditorialHome({
    banner: site.banner,
    eyebrow: "For independent beauty & wellness",
    eyebrowPhrases: site.typewriter,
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
    audienceTitleLead: "Built for independent professionals",
    audienceTitleEm: "and studios.",
    audienceBody: "",
    audiences: audienceCards.map((card) => ({
      href: card.href,
      title: card.title,
      body: card.caption,
    })),
    featuresKicker: "Product",
    featuresTitleLead: "Everything you need",
    featuresTitleEm: "to run your business.",
    features: [
      {
        href: "/features/website-builder",
        title: "Website builder",
        body: "Create a website with your own photos, services and branding.",
      },
      {
        href: "/features/appointments",
        title: "Appointment management",
        body: "Confirm bookings, manage changes and let clients reschedule within your policies.",
      },
      {
        href: "/features/scheduling",
        title: "Scheduling",
        body: "Set your working hours, breaks and availability.",
      },
      {
        href: "/features/payments",
        title: "Payments",
        body: "Collect deposits, accept full payments or send payment links through Stripe, Square or PayPal.",
      },
      {
        href: "/features/notifications",
        title: "Email & SMS",
        body: "Send automatic reminders, confirmations and follow-ups.",
      },
      {
        href: "/features/gift-cards",
        title: "Gift cards & packages",
        body: "Sell digital gift cards and prepaid appointments on your website.",
      },
      {
        href: "/features/team",
        title: "Team management",
        body: "Give each team member their own calendar and access to the tools they need.",
      },
      {
        href: "/features/clients",
        title: "Client management",
        body: "Keep contact details, notes, appointments and purchase history together.",
      },
    ],
    templates: {
      kicker: "Templates",
      titleLead: "See what you can build.",
      titleEm: "",
      body: "Explore complete websites and try booking as a client.",
      href: TEMPLATE_PREVIEWS_URL,
      cta: "View all templates",
      images: [
        {
          name: "Nail studio",
          src: BOOKING_SITE_IMAGE,
          alt: "Nail studio website template",
          href: `${ADMIN_PREVIEWS}/full/d/nails`,
        },
        {
          name: "Hair salon",
          src: "/assets/templates/salon-b-home-v2.png",
          alt: "Hair salon website template",
          href: `${ADMIN_PREVIEWS}/full/b/salon`,
        },
        {
          name: "Massage & wellness",
          src: "/assets/templates/spa-b-home-v3.png",
          alt: "Massage and wellness website template",
          href: `${ADMIN_PREVIEWS}/full/b/spa`,
        },
        {
          name: "Tattoo studio",
          src: "/assets/templates/tattoo-c-home-v3.png",
          alt: "Tattoo studio website template",
          href: `${ADMIN_PREVIEWS}/full/c/tattoo`,
        },
      ],
    },
    discover: {
      titleLead: "Built to be found.",
      titleEm: "By people, Google, and ChatGPT.",
      body: "Your website gives clients a place to discover your work. Hacado automatically organizes your business information so search engines and AI assistants can understand what you offer.",
      href: "/features/website-builder",
      linkLabel: "Discover the website builder",
      points: [
        {
          href: "/features/website-builder",
          title: "Your own website",
          body: "Showcase your services, prices, gallery and booking experience under your own brand.",
        },
        {
          href: "/features/website-builder",
          title: "Google Search",
          body: "Help Google understand your business, services and website content.",
        },
        {
          href: "/features/website-builder",
          title: "AI discovery",
          body: "Make your public business information easier for AI assistants like ChatGPT, Claude and Gemini to understand.",
        },
      ],
    },
    ai: {
      kicker: "Avo",
      titleLead: "Meet Avo,",
      titleEm: "your AI business assistant.",
      body: "Ask Avo to build a page, write a reminder, create a gift card or help manage your appointments. Just tell it what you need.",
      bullets: [],
      signupUrl: SIGNUP_URL,
      signupLabel: "Try Avo for free",
      secondaryLinks: [],
    },
    insights: {
      titleLead: "Know what needs your attention.",
      titleEm: "",
      body: "Avo keeps an eye on your calendar, clients and payments and brings important updates to your attention.",
      opportunities: [
        {
          title: "Fill an opening",
          body: "Find clients on your waitlist who could take an unexpected opening in tomorrow's calendar.",
        },
        {
          title: "Bring clients back",
          body: "See which regular clients may be ready for another appointment.",
        },
        {
          title: "Follow up on payments",
          body: "Spot outstanding balances and prepare a friendly payment reminder.",
        },
        {
          title: "Plan ahead",
          body: "Get ready for upcoming holidays with gift cards, emails and website promotions.",
        },
      ],
      steps: [],
      controls: "You decide what gets sent or published.",
      availability: "",
      href: `${DOCS_URL}/docs/avo/insights`,
      linkLabel: "Learn about Avo Insights",
    },
    stepsKicker: "How it works",
    stepsTitleLead: "How it works",
    stepsTitleEm: "",
    steps: stepsHome,
    storiesKicker: "Story",
    storiesTitleLead: "It started with",
    storiesTitleEm: "a nail studio in Raleigh.",
    testimonial,
    compareKicker: "Switch",
    compareTitleLead: "Switching from another",
    compareTitleEm: "booking platform?",
    compareBody:
      "Bring your business details and services from Booksy, Fresha, GlossGenius or Setmore. Import your existing client list from a CSV file whenever you're ready.",
    compareHref: "/compare",
    compareTable: null,
    pricingKicker: "Pricing",
    pricingTitleLead: "Start free.",
    pricingTitleEm: "Grow at your own pace.",
    pricingBody:
      "Upgrade when you need unlimited bookings, online payments, your own domain or a team.",
    plans: homePlans.map((plan) => ({
      ...plan,
      href: SIGNUP_URL,
    })),
    pricingDetailsHref: "/pricing",
    faqKicker: "FAQ",
    faqTitleLead: "Frequently asked questions",
    faqTitleEm: "",
    faqs: homeFaqs,
    ctaKicker: "Get started",
    ctaTitleLead: "Ready to create your",
    ctaTitleEm: "booking website?",
    ctaBody: "Start for free. No credit card required.",
    ctaLabel: "Create my booking site",
  });

  return pageDoc({
    title: "Hacado - Booking Website Builder for Salons & Studios",
    slug: "home",
    description: `${site.tagline} ${site.heroBody}`,
    keywords: keywords(
      "scheduling software",
      "booking website",
      "salon website",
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
      ...editorial.after,
    ],
  });
}
