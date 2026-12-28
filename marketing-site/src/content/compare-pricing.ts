export type ComparePricing = {
  switchAnswer: string;
  stayAnswer: string;
  rows: { feature: string; cells: string[] }[];
  note: string;
  sources: { label: string; href: string }[];
};

export const comparePricing: Record<string, ComparePricing> = {
  fresha: {
    switchAnswer:
      "Consider Hacado if you want your own multi-page booking website and bring clients through your own channels.",
    stayAnswer:
      "Fresha may be a better fit if its marketplace discovery or salon management features are central to your business.",
    rows: [
      {
        feature: "Subscription",
        cells: [
          "Free; Solo $29/mo; Studio $59/mo",
          "Independent $19.95/mo; Team $14.95/mo per bookable team member",
        ],
      },
      {
        feature: "Team",
        cells: [
          "Studio includes 5 seats; extra seats $4/mo each",
          "Team is charged per bookable team member",
        ],
      },
      {
        feature: "New clients",
        cells: [
          "No marketplace or marketplace commission",
          "A one-time fee applies to new clients from Fresha Marketplace; confirm current terms",
        ],
      },
      {
        feature: "Payments",
        cells: [
          "Rates depend on your connected processor",
          "Processing fees apply; check current rates and payment type",
        ],
      },
    ],
    note: "Fresha pricing and fees vary by region and service. Confirm your location and payment terms before switching.",
    sources: [
      { label: "Fresha pricing", href: "https://www.fresha.com/pricing" },
    ],
  },
  booksy: {
    switchAnswer:
      "Consider Hacado if you want a branded multi-page website and already attract clients through referrals, search, or social media.",
    stayAnswer:
      "Booksy may be a better fit if its marketplace or optional Boost advertising is an important source of new clients.",
    rows: [
      {
        feature: "Subscription",
        cells: [
          "Free; Solo $29/mo; Studio $59/mo",
          "$34.99/mo plus tax; $20/mo per additional user on the US barber offer",
        ],
      },
      {
        feature: "New clients",
        cells: [
          "No marketplace or marketplace commission",
          "Optional Boost: 30% of first visit, $10 minimum and $100 maximum",
        ],
      },
      {
        feature: "Payments",
        cells: [
          "Rates depend on your connected processor",
          "Processing and hardware are additional; confirm current rates",
        ],
      },
      {
        feature: "Team",
        cells: [
          "Studio includes 5 seats; extra seats $4/mo each",
          "$20/mo per additional user on the US barber offer",
        ],
      },
    ],
    note: "Booksy prices and Boost terms can vary by market. Check the current offer for your business.",
    sources: [
      {
        label: "Booksy barber pricing",
        href: "https://biz.booksy.com/who-loves-us/barber",
      },
      {
        label: "Booksy Boost fees",
        href: "https://support.booksy.com/hc/en-us/articles/16486248108946-How-does-Boost-pricing-work",
      },
    ],
  },
  styleseat: {
    switchAnswer:
      "Consider Hacado if your clients already find you through referrals, social media, or search and you want a multi-page website on your own domain. Solo includes online payments and a custom domain.",
    stayAnswer:
      "StyleSeat may be a better fit if its marketplace brings you clients or you value its optional Smart Pricing. Check the value of those bookings before leaving.",
    rows: [
      {
        feature: "Subscription",
        cells: [
          "Free; Solo $29/mo; Studio $59/mo",
          "$19/mo or $199/year billed annually",
        ],
      },
      {
        feature: "Card processing",
        cells: [
          "Rates depend on your connected processor",
          "2.5% + 30¢ in person; 2.6% + 30¢ card on file",
        ],
      },
      {
        feature: "New client discovery",
        cells: [
          "No marketplace or marketplace commission",
          "Optional New Client Connection: 30% of first service, capped at $50",
        ],
      },
      {
        feature: "Other charges",
        cells: [
          "Domain and payments require Solo or Studio; SMS usage may cost extra",
          "Client booking fee $2.35; optional Smart Pricing 5.5%, capped at $16.50; custom website $10/mo",
        ],
      },
    ],
    note: "Growth feature fees are optional and additional to processing. Confirm current pricing and eligibility before deciding.",
    sources: [
      {
        label: "StyleSeat pricing article",
        href: "https://www.styleseat.com/blog/how-much-does-styleseat-cost",
      },
    ],
  },
  boulevard: {
    switchAnswer:
      "Consider Hacado if you are an independent or small studio that wants its own website, booking, and payments without a larger salon operations suite.",
    stayAnswer:
      "Boulevard may be a better fit for multi-location operations or teams that rely on its advanced salon, clinical, and reporting tools.",
    rows: [
      {
        feature: "Subscription",
        cells: [
          "Free; Solo $29/mo; Studio $59/mo",
          "Essentials listed at $143/mo for one location and up to 5 providers; confirm billing terms",
        ],
      },
      {
        feature: "Team",
        cells: [
          "Studio includes 5 seats; extra seats $4/mo each",
          "Premier and Prestige are priced per location with unlimited providers",
        ],
      },
      {
        feature: "Payments",
        cells: [
          "Rates depend on your connected processor",
          "Processing and card reader billed separately; request your rate",
        ],
      },
      {
        feature: "Extras",
        cells: [
          "100 SMS credits on Solo; 300 on Studio",
          "Message overages and some add-ons cost extra; forms start at $65/mo per location",
        ],
      },
    ],
    note: "Boulevard pricing depends on plan, billing, location and offers. Request a current quote and check the features your team needs.",
    sources: [
      { label: "Boulevard pricing", href: "https://www.joinblvd.com/pricing" },
    ],
  },
  squire: {
    switchAnswer:
      "Consider Hacado if your barbershop wants a multi-page website alongside booking and team calendars, and does not need a barber-specific operations suite.",
    stayAnswer:
      "SQUIRE may be a better fit if your shop relies on its barber-specific workflows, rent or commission collection, or branded app.",
    rows: [
      {
        feature: "Subscription",
        cells: [
          "Free; Solo $29/mo; Studio $59/mo",
          "Independent $30/mo; Pro $50/mo; Executive $150/mo per shop; Titan $250/mo per shop",
        ],
      },
      {
        feature: "Team",
        cells: [
          "Studio includes 5 seats; extra seats $4/mo each",
          "Pro includes multiple barber accounts; confirm plan details for your shop",
        ],
      },
      {
        feature: "Payments",
        cells: [
          "Rates depend on your connected processor",
          "Payment processing terms: confirm with SQUIRE",
        ],
      },
      {
        feature: "Add-ons",
        cells: [
          "Custom domain and payments on Solo or Studio",
          "Executive lists branded landing pages at $25/mo and Operator at $99/mo",
        ],
      },
    ],
    note: "Plan features and payment terms may vary. Ask SQUIRE for a quote for your shop and payment mix.",
    sources: [
      { label: "SQUIRE pricing", href: "https://getsquire.com/pricing" },
    ],
  },
  glossgenius: {
    switchAnswer:
      "Consider Hacado if you want a multi-page website with your own domain and a choice of connected payment processors, in addition to booking.",
    stayAnswer:
      "GlossGenius may be a better fit if you prefer its integrated beauty-business workflow, card processing, or advanced team and clinical features.",
    rows: [
      {
        feature: "Subscription",
        cells: [
          "Free; Solo $29/mo; Studio $59/mo",
          "Standard $28/mo; Gold $56/mo; Platinum $168/mo. Annual billing: $24, $48, $148/mo respectively",
        ],
      },
      {
        feature: "In-person card",
        cells: [
          "Rates depend on your connected processor",
          "2.4% + 15¢ per transaction",
        ],
      },
      {
        feature: "Team",
        cells: [
          "Studio includes 5 seats; extra seats $4/mo each",
          "Gold supports up to 9 team members; Platinum supports unlimited",
        ],
      },
      {
        feature: "Additional charges",
        cells: [
          "Custom domain and payments require Solo or Studio; SMS usage may cost extra",
          "Reception $50/mo; payroll $40/mo plus $6 per paid team member; extra locations cost more",
        ],
      },
    ],
    note: "GlossGenius prices shown are for beauty and wellness plans; annual rates require annual billing. Online payment and other fees may differ from in-person rates.",
    sources: [
      { label: "GlossGenius pricing", href: "https://glossgenius.com/pricing" },
    ],
  },
};
