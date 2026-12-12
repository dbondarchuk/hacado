import { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import {
  InstagramMediaContainerProps,
  InstagramMediaContainerPropsDefaults,
} from "./schema";

const MediaPropsDefaults = {
  props: {
    type: "photo",
    src: "/assets/placeholder/400x200.jpg",
    alt: "Sample image",
    linkHref: null,
    poster: null,
    controls: false,
    autoplay: true,
    loop: true,
    muted: true,
    preload: "metadata",
  },
  style: {
    textAlign: [{ value: "center" }],
    objectFit: [{ value: "cover" }],
    objectPosition: [{ value: { x: 50, y: 50 } }],
    verticalAlign: [{ value: "middle" }],
    maxWidth: [{ value: { value: 100, unit: "%" } }],
    display: [{ value: "block" }],
    textDecoration: [{ value: "none" }],
  },
};

const CellContainerPropsDefaults = {
  style: {
    display: [{ value: "flex" }],
    flexDirection: [{ value: "column" }],
    width: [{ value: { value: 100, unit: "%" } }],
    minWidth: [{ value: { value: 0, unit: "rem" } }],
    overflow: [{ value: "hidden" }],
  },
  props: {
    children: [],
  },
};

export const instagramGalleryGridStyle = {
  display: [{ value: "grid" }],
  gridTemplateColumns: [
    { value: "1fr" },
    { value: "repeat(2, 1fr)", breakpoint: ["md" as const] },
    { value: "repeat(3, 1fr)", breakpoint: ["lg" as const] },
  ],
  gap: [{ value: { value: 1, unit: "rem" } }],
  width: [{ value: { value: 100, unit: "%" } }],
  alignItems: [{ value: "stretch" }],
};

/** One grid cell holding a Media block bound to the current `{{ media.* }}` item. */
export const buildInstagramMediaCell = (itemName = "media"): TEditorBlock => ({
  id: generateId(),
  type: "Container",
  repeatable: { value: itemName, itemName },
  data: {
    ...CellContainerPropsDefaults,
    props: {
      children: [
        {
          id: generateId(),
          type: "Media",
          data: {
            ...MediaPropsDefaults,
            props: {
              ...MediaPropsDefaults.props,
              type: `{{ ${itemName}.type }}`,
              src: `{{ ${itemName}.url }}`,
              alt: `{{ ${itemName}.alt }}`,
              poster: `{{ ${itemName}.posterUrl }}`,
            },
            style: {
              ...MediaPropsDefaults.style,
              width: [{ value: { value: 100, unit: "%" } }],
              height: [{ value: { value: 16, unit: "rem" } }],
            },
          },
        },
      ],
    },
  },
});

export const InstagramMediaContainerDefaultValue =
  (): InstagramMediaContainerProps => ({
    ...InstagramMediaContainerPropsDefaults,
    style: instagramGalleryGridStyle,
    props: {
      ...InstagramMediaContainerPropsDefaults.props,
      children: [buildInstagramMediaCell()],
    },
  });
