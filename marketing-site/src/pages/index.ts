import { allSeoLandingPages } from "../content/seoPages";
import { comparePages, features } from "../content/site";
import { useCases } from "../content/useCases";
import {
  compareAlternativeRedirectPages,
  compareHubPage,
  comparePage,
} from "./compare";
import { featurePage, featuresHubPage } from "./features";
import { homePage } from "./home";
import { breadcrumbJsonLd, webPageJsonLd } from "./json-ld";
import { seoLandingPage, seoLandingRedirectPages } from "./seo";
import { MAIN_HEADER_NAME } from "./shared";
import {
  aboutPage,
  contactPage,
  integrationsPage,
  notFoundPage,
  photoCreditsPage,
  pricingPage,
  privacyPage,
  revenueToolsRedirect,
  smsPolicyPage,
  supportPage,
  termsPage,
} from "./site";
import { useCasePage, useCasesHubPage } from "./use-cases";

export {
  buildFooter,
  buildHeader,
  buildHeaders,
  buildHeroHeader,
} from "./chrome";
export { HERO_HEADER_NAME, MAIN_FOOTER_NAME, MAIN_HEADER_NAME } from "./shared";

export function buildPages() {
  return [
    homePage(),
    featuresHubPage(),
    revenueToolsRedirect(),
    ...features.map(featurePage),
    useCasesHubPage(),
    ...useCases.map(useCasePage),
    compareHubPage(),
    ...comparePages.map(comparePage),
    ...compareAlternativeRedirectPages(),
    ...allSeoLandingPages.map(seoLandingPage),
    ...seoLandingRedirectPages(),
    pricingPage(),
    integrationsPage(),
    aboutPage(),
    photoCreditsPage(),
    supportPage(),
    contactPage(),
    privacyPage(),
    termsPage(),
    smsPolicyPage(),
    notFoundPage(),
  ].map((page) => {
    const children = page.content.data.children;
    const isRedirect = children.some(
      (child) =>
        !!child &&
        typeof child === "object" &&
        "type" in child &&
        child.type === "Redirect",
    );
    const parents: Record<string, string> = {
      features: "Features",
      "use-cases": "Who it's for",
      compare: "Compare",
    };
    const parent = page.slug.split("/")[0]!;
    const breadcrumbs = [
      { name: "Home", path: "/" },
      ...(page.slug.includes("/") && parents[parent]
        ? [{ name: parents[parent], path: `/${parent}` }]
        : []),
      { name: page.title, path: `/${page.slug}` },
    ];

    return {
      ...page,
      headerName: page.headerName ?? MAIN_HEADER_NAME,
      content:
        page.slug === "404" || isRedirect
          ? page.content
          : {
              ...page.content,
              data: {
                ...page.content.data,
                children: [
                  ...children,
                  webPageJsonLd(page),
                  ...(page.slug === "home"
                    ? []
                    : [breadcrumbJsonLd(breadcrumbs)]),
                ],
              },
            },
    };
  });
}
