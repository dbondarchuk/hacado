/** Use-case hub + detail pages. */
import {
  accordion,
  bulletRow,
  button,
  C,
  cardLink,
  container,
  creamCard,
  ctaBand,
  grid,
  heading,
  image,
  lightbox,
  pageDoc,
  pageHero,
  relatedLinks,
  section,
  sectionIntro,
  SIGNUP_URL,
  size,
  spacer,
  step,
  sv,
  text,
} from "../blocks";
import { useCases } from "../content/useCases";
import { faqJsonLd } from "./json-ld";
import { HERO_HEADER_NAME, keywords } from "./shared";

export function useCasesHubPage() {
  const beauty = useCases.filter((u) => u.cluster === "beauty");
  const other = useCases.filter((u) => u.cluster === "other");
  const card = (u: (typeof useCases)[number], index: number) =>
    cardLink({
      href: `/use-cases/${u.slug}`,
      title: u.title,
      body: u.summary,
      eyebrow: u.persona,
      image: u.image,
      index,
    });

  return pageDoc({
    title: "Who it's for",
    slug: "use-cases",
    headerName: HERO_HEADER_NAME,
    description:
      "Studios and chairs, coaches and clinics, tutors, teams, and businesses opening a book from zero.",
    keywords: keywords("use cases", "salons", "coaches", "tutors"),
    children: [
      pageHero({
        eyebrow: "Who it's for",
        title: "Hacado works for anyone who sells appointments",
        body: "Studios and chairs, coaches and clinics, tutors, teams, and businesses opening a book from zero. The first customer was a nail studio. The product is not limited to one trade.",
        image: "/assets/photos/use-cases-hub-hero.jpg",
        overlay: true,
      }),
      section([
        sectionIntro({
          eyebrow: "Studios",
          title: "The booking page sits next to your work",
          body: "Salon desks, solo chairs, and clinic floors. One branded site for people who book appointments.",
        }),
      ]),
      section([
        sectionIntro({
          eyebrow: "Beauty & personal care",
          title: "Studios and chairs",
        }),
        grid(beauty.map(card), "repeat(2, minmax(0, 1fr))"),
      ]),
      section([
        sectionIntro({
          eyebrow: "Practices, teams, and launch",
          title: "Same book, different trade",
          body: "Coaches, clinics, tutors, and anyone starting without a website use the same site, calendar, and payments.",
        }),
        grid(other.map(card), "repeat(2, minmax(0, 1fr))"),
      ]),
      ctaBand("Your book, your site", "Publish a branded page this afternoon."),
    ],
  });
}

export function useCasePage(u: (typeof useCases)[number]) {
  return pageDoc({
    title: u.title,
    slug: `use-cases/${u.slug}`,
    headerName: HERO_HEADER_NAME,
    description: u.summary,
    keywords: keywords(u.title, u.persona),
    children: [
      pageHero({
        eyebrow: u.persona,
        title: u.headline ?? u.title,
        body: u.summary,
        image: u.image,
        overlay: true,
        buttons: [
          button("Create my website for free", SIGNUP_URL, "primary"),
          ...(u.exampleHref
            ? [
                button(
                  u.exampleLabel ?? "View live examples",
                  u.exampleHref,
                  "brand",
                ),
              ]
            : []),
        ],
      }),
      ...(u.exampleImage
        ? [
            section([
              sectionIntro({
                title: "See a website example",
                body: "A real booking website clients can browse and book from.",
              }),
              image(u.exampleImage, `${u.title} website example`, {
                width: size(100, "%"),
                height: [
                  { value: { value: 13, unit: "rem" } },
                  { value: { value: 28, unit: "rem" }, breakpoint: ["md"] },
                ],
                objectFit: sv("cover"),
                objectPosition: [{ value: { x: 50, y: 0 } }],
              }),
            ]),
          ]
        : []),
      section([
        grid(
          [
            container(
              [
                heading("h2", "The daily friction", {
                  fontSize: sv({ value: 1.875, unit: "rem" }),
                }),
                text(u.problem, { color: sv(C.foreground) }),
              ],
              { gap: sv({ value: 0.75, unit: "rem" }) },
            ),
            container(
              [
                heading("h2", "With Hacado", {
                  fontSize: sv({ value: 1.875, unit: "rem" }),
                }),
                text(u.outcome, { color: sv(C.foreground) }),
              ],
              { gap: sv({ value: 0.75, unit: "rem" }) },
            ),
          ],
          "repeat(2, minmax(0, 1fr))",
        ),
      ]),
      section([
        grid(
          u.bullets.map((b, i) => creamCard([bulletRow(b)], i)),
          "repeat(2, minmax(0, 1fr))",
        ),
      ]),
      ...u.sections.map((sec) =>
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
      section([lightbox(u.gallery, u.title)], {
        display: sv("flex"),
        flexDirection: [
          { value: "column" },
          { value: "row", breakpoint: ["md"] },
        ],
        overflow: sv("auto"),
        gap: sv({ value: 0.5, unit: "rem" }),
      }),
      section([
        sectionIntro({ title: "Get live" }),
        grid(
          u.steps.map((s, i) =>
            step(String(i + 1).padStart(2, "0"), s.title, s.body),
          ),
          "repeat(3, minmax(0, 1fr))",
        ),
      ]),
      section([
        sectionIntro({ title: "FAQ" }),
        accordion(u.faqs),
        faqJsonLd(u.faqs),
      ]),
      u.related.length
        ? section([
            sectionIntro({ title: "Related" }),
            relatedLinks(
              u.related.map((r) => ({ label: r.label, href: r.href })),
            ),
          ])
        : spacer(0),
      ctaBand(
        "Ready to make it yours?",
        "Build your website, start accepting bookings and grow your business with Hacado.",
      ),
    ],
  });
}
