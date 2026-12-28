import { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import {
  GoogleReviewsContainerProps,
  GoogleReviewsContainerPropsDefaults,
} from "./schema";

export const googleReviewsGridStyle = {
  display: [{ value: "grid" }],
  gridTemplateColumns: [
    { value: "1fr" },
    { value: "repeat(2, 1fr)", breakpoint: ["md" as const] },
  ],
  gap: [{ value: { value: 1, unit: "rem" } }],
  width: [{ value: { value: 100, unit: "%" } }],
  alignItems: [{ value: "stretch" }],
};

export const buildGoogleReviewCell = (itemName = "review"): TEditorBlock => ({
  id: generateId(),
  type: "Container",
  repeatable: { value: itemName, itemName },
  data: {
    style: {
      display: [{ value: "flex" }],
      flexDirection: [{ value: "column" }],
      gap: [{ value: { value: 0.5, unit: "rem" } }],
      width: [{ value: { value: 100, unit: "%" } }],
      padding: [
        {
          value: {
            top: { value: 1, unit: "rem" },
            bottom: { value: 1, unit: "rem" },
            left: { value: 1, unit: "rem" },
            right: { value: 1, unit: "rem" },
          },
        },
      ],
    },
    props: {
      children: [
        {
          id: generateId(),
          type: "Text",
          data: {
            props: { text: `{{ ${itemName}.author }}` },
            style: { fontWeight: [{ value: "600" }] },
          },
        },
        {
          id: generateId(),
          type: "Text",
          data: {
            props: { text: `{{ ${itemName}.rating }} / 5` },
          },
        },
        {
          id: generateId(),
          type: "Text",
          data: {
            props: { text: `{{ ${itemName}.comment }}` },
          },
        },
      ],
    },
  },
});

export const GoogleReviewsContainerDefaultValue =
  (): GoogleReviewsContainerProps => ({
    ...GoogleReviewsContainerPropsDefaults,
    style: googleReviewsGridStyle,
    props: {
      ...GoogleReviewsContainerPropsDefaults.props,
      children: [buildGoogleReviewCell()],
    },
  });
