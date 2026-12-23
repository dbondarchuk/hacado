import { generateId } from "@hacado/builder/helpers";
import { COLORS } from "@hacado/page-builder-base/style/colors";
import { ContainerPropsDefaults } from "../container/defaults";
import type { StickyBannerProps } from "./schema";

export const StickyBannerPropsDefaults = () =>
  ({
    style: {
      width: [
        {
          value: {
            value: 100,
            unit: "%",
          },
        },
      ],
      backgroundColor: [
        {
          value: COLORS.primary.value,
        },
      ],
      padding: [
        {
          value: {
            top: { value: 0, unit: "rem" },
            right: { value: 0, unit: "rem" },
            bottom: { value: 0, unit: "rem" },
            left: { value: 0, unit: "rem" },
          },
        },
      ],
      boxShadow: [
        {
          value: {
            x: 0,
            y: 2,
            blur: 12,
            spread: -2,
            color: COLORS.foreground.value,
            inset: false,
          },
        },
      ],
    },
    props: {
      show: "always",
      position: "top",
      showCloseButton: true,
      content: {
        children: [
          {
            type: "Container",
            id: generateId(),
            data: {
              props: {
                children: [
                  {
                    type: "Text",
                    id: generateId(),
                    data: {
                      props: {
                        value: [
                          {
                            type: "paragraph",
                            content: [
                              {
                                text: "Announcement banner message goes here.",
                              },
                            ],
                          },
                        ],
                      },
                      style: {
                        fontFamily: [{ value: "PRIMARY" }],
                        fontSize: [
                          {
                            value: { value: 0.95, unit: "rem" },
                          },
                        ],
                        fontWeight: [{ value: "500" }],
                        color: [
                          {
                            value: COLORS["primary-foreground"].value,
                          },
                        ],
                        textAlign: [{ value: "center" }],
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
                      },
                    },
                  },
                ],
              },
              style: {
                ...ContainerPropsDefaults.style,
                display: [{ value: "flex" }],
                flexDirection: [{ value: "row" }],
                justifyContent: [{ value: "center" }],
                alignItems: [{ value: "center" }],
                gap: [
                  {
                    value: {
                      value: 0.75,
                      unit: "rem",
                    },
                  },
                ],
                padding: [
                  {
                    value: {
                      top: { value: 0.75, unit: "rem" },
                      right: { value: 2.5, unit: "rem" },
                      bottom: { value: 0.75, unit: "rem" },
                      left: { value: 1.5, unit: "rem" },
                    },
                  },
                ],
                minHeight: [
                  {
                    value: { value: 3, unit: "rem" },
                  },
                ],
                width: [
                  {
                    value: { value: 100, unit: "%" },
                  },
                ],
              },
            },
          },
        ],
      },
    },
  }) as const satisfies StickyBannerProps;
