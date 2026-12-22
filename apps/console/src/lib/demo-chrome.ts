import type { PageHeaderUpdateModel } from "@hacado/types/pages";
import { formatPostalAddress } from "@hacado/types/utils";
import type { DemoGenerationContext } from "./types";

export function demoHeader(
  base: string,
  hasLogo: boolean,
): PageHeaderUpdateModel {
  return {
    name: "Demo header",
    showLogo: hasLogo,
    position: "static",
    menu: [
      { type: "link", label: "Home", url: base || "/" },
      {
        type: "button",
        label: "Book now",
        mobile: { useDifferentLabel: true, label: "Book" },
        url: `${base}/book`,
        variant: "default",
        showOnMobileHeader: true,
      },
    ],
  };
}

/** A page-builder footer document, supplied with the prospect's actual details. */
export function demoFooter(brief: DemoGenerationContext) {
  const lines: { text: string; href?: string }[] = [
    { text: brief.businessName },
    ...(brief.email
      ? [{ text: brief.email, href: `mailto:${brief.email}` }]
      : []),
    ...(brief.phone
      ? [
          {
            text: brief.phone,
            href: `tel:${brief.phone.replace(/[^+\d]/g, "")}`,
          },
        ]
      : []),
    ...(brief.address && formatPostalAddress(brief.address)
      ? [{ text: formatPostalAddress(brief.address) }]
      : []),
  ];

  return {
    id: "demo-footer",
    type: "PageLayout",
    data: {
      fontFamily: "PRIMARY",
      fullWidth: true,
      children: [
        {
          id: "demo-footer-container",
          type: "Container",
          data: {
            style: {
              display: [{ value: "flex" }],
              flexDirection: [{ value: "column" }],
              gap: [{ value: { value: 0.5, unit: "rem" } }],
              padding: [
                {
                  value: {
                    top: { value: 3, unit: "rem" },
                    bottom: { value: 3, unit: "rem" },
                    left: { value: 5, unit: "%" },
                    right: { value: 5, unit: "%" },
                  },
                },
              ],
            },
            props: {
              children: lines.map(({ text, href }, index) => ({
                id: `demo-footer-line-${index}`,
                type: href ? "Link" : "Text",
                data: {
                  props: href
                    ? {
                        url: href,
                        target: "_self",
                        children: [
                          {
                            id: `demo-footer-link-${index}`,
                            type: "InlineText",
                            data: { props: { text } },
                          },
                        ],
                      }
                    : { value: [{ type: "paragraph", content: [{ text }] }] },
                  style: {
                    padding: [
                      {
                        value: {
                          top: { value: 0, unit: "rem" },
                          bottom: { value: 0, unit: "rem" },
                          left: { value: 0, unit: "rem" },
                          right: { value: 0, unit: "rem" },
                        },
                      },
                    ],
                    ...(index === 0 ? { fontWeight: [{ value: "bold" }] } : {}),
                  },
                },
              })),
            },
          },
        },
      ],
    },
  };
}
