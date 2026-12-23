import { generateId } from "@hacado/builder/helpers";
import { COLORS } from "@hacado/page-builder-base/style/colors";
import { ButtonPropsDefaults } from "../button/defaults";
import { InlineContainerPropsDefaults } from "../inline-container/defaults";
import type { PopupProps } from "./schema";

export const PopupPropsDefaults = () =>
  ({
    style: {
      padding: [
        {
          value: {
            top: { value: 1.5, unit: "rem" },
            right: { value: 1.5, unit: "rem" },
            bottom: { value: 1.5, unit: "rem" },
            left: { value: 1.5, unit: "rem" },
          },
        },
      ],
      maxWidth: [
        {
          value: {
            value: 28,
            unit: "rem",
          },
        },
      ],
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
          value: COLORS.card.value,
        },
      ],
      borderRadius: [
        {
          value: { value: 0.75, unit: "rem" },
        },
      ],
      gap: [
        {
          value: {
            value: 0.75,
            unit: "rem",
          },
        },
      ],
      boxShadow: [
        {
          value: {
            x: 0,
            y: 8,
            blur: 30,
            spread: -8,
            color: COLORS.foreground.value,
            inset: false,
          },
        },
      ],
    },
    props: {
      show: "always",
      overlay: "blur",
      title: {
        children: [
          {
            type: "InlineContainer",
            data: {
              props: {
                children: [
                  {
                    type: "InlineText",
                    data: {
                      props: { text: "Popup title" },
                      style: {
                        display: [
                          {
                            value: "inline-block",
                          },
                        ],
                        width: [
                          {
                            value: { value: 100, unit: "%" },
                          },
                        ],
                        fontFamily: [{ value: "SECONDARY" }],
                        fontWeight: [{ value: "bold" }],
                        fontSize: [
                          {
                            value: { value: 1.25, unit: "rem" },
                          },
                        ],
                        color: [{ value: COLORS.foreground.value }],
                      },
                    },
                    id: generateId(),
                  },
                ],
              },
              style: {
                display: [
                  {
                    value: "block",
                  },
                ],
                width: [
                  {
                    value: {
                      value: 100,
                      unit: "%",
                    },
                  },
                ],
              },
            },
            id: generateId(),
          },
        ],
      },
      subtitle: {
        children: [
          {
            type: "InlineContainer",
            data: {
              props: {
                children: [
                  {
                    type: "InlineText",
                    data: {
                      props: { text: "Popup subtitle" },
                      style: {
                        display: [
                          {
                            value: "inline-block",
                          },
                        ],
                        width: [
                          {
                            value: { value: 100, unit: "%" },
                          },
                        ],
                        fontFamily: [{ value: "PRIMARY" }],
                        fontSize: [
                          {
                            value: { value: 0.95, unit: "rem" },
                          },
                        ],
                        color: [{ value: COLORS["muted-foreground"].value }],
                      },
                    },
                    id: generateId(),
                  },
                ],
              },
              style: {
                display: [
                  {
                    value: "block",
                  },
                ],
                width: [
                  {
                    value: { value: 100, unit: "%" },
                  },
                ],
              },
            },
            id: generateId(),
          },
        ],
      },
      content: {
        children: [
          {
            type: "Container",
            data: {
              props: {
                children: [
                  {
                    type: "Text",
                    data: {
                      props: {
                        value: [
                          {
                            type: "paragraph",
                            content: [
                              {
                                text: "Share a short announcement or update here.",
                              },
                            ],
                          },
                        ],
                      },
                      style: {
                        fontFamily: [{ value: "PRIMARY" }],
                        fontSize: [
                          {
                            value: { value: 1, unit: "rem" },
                          },
                        ],
                        color: [{ value: COLORS.foreground.value }],
                        padding: [
                          {
                            value: {
                              top: { value: 0.25, unit: "rem" },
                              bottom: { value: 0.25, unit: "rem" },
                              left: { value: 0, unit: "rem" },
                              right: { value: 0, unit: "rem" },
                            },
                          },
                        ],
                      },
                    },
                    id: generateId(),
                  },
                ],
              },
              style: {
                display: [
                  {
                    value: "flex",
                  },
                ],
                flexDirection: [
                  {
                    value: "column",
                  },
                ],
                justifyContent: [
                  {
                    value: "flex-start",
                  },
                ],
                alignItems: [
                  {
                    value: "flex-start",
                  },
                ],
                gap: [
                  {
                    value: {
                      value: 0.5,
                      unit: "rem",
                    },
                  },
                ],
              },
              id: generateId(),
            },
            id: generateId(),
          },
        ],
      },
      buttons: {
        children: [
          {
            type: "Container",
            data: {
              props: {
                children: [
                  {
                    type: "Button",
                    data: {
                      props: {
                        type: "action",
                        action: "close-modal",
                        children: [
                          {
                            type: "InlineContainer",
                            id: generateId(),
                            data: {
                              style: InlineContainerPropsDefaults.style,
                              props: {
                                children: [
                                  {
                                    type: "InlineText",
                                    id: generateId(),
                                    data: {
                                      props: { text: "Got it" },
                                    },
                                  },
                                ],
                              },
                            },
                          },
                        ],
                      },
                      style: ButtonPropsDefaults().style,
                    },
                    id: generateId(),
                  },
                ],
              },
              style: {
                display: [
                  {
                    value: "flex",
                  },
                ],
                flexDirection: [
                  {
                    value: "column",
                  },
                  {
                    value: "row",
                    breakpoint: ["sm"],
                  },
                ],
                justifyContent: [
                  {
                    value: "flex-end",
                  },
                ],
                alignItems: [
                  {
                    value: "center",
                  },
                ],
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
                      top: { value: 0.5, unit: "rem" },
                      bottom: { value: 0, unit: "rem" },
                      left: { value: 0, unit: "rem" },
                      right: { value: 0, unit: "rem" },
                    },
                  },
                ],
              },
              id: generateId(),
            },
            id: generateId(),
          },
        ],
      },
    },
  }) as const satisfies PopupProps;
