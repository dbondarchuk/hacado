import { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import { TemplatesConfiguration } from "@hacado/builder/types";
import { AllKeys } from "@hacado/i18n";
import type { BuilderKeys } from "@hacado/i18n/keys";
import { GalleryHorizontalEnd, Images } from "lucide-react";
import {
  InstagramAdminKeys,
  InstagramAdminNamespace,
} from "../translations/types";
import {
  buildInstagramMediaCell,
  instagramGalleryGridStyle,
} from "./media-container/defaults";
import { InstagramMediaContainerPropsDefaults } from "./media-container/schema";

const LightboxPropsDefaults = {
  props: {
    overlay: "default",
    showAltAsDescription: true,
    navigation: true,
    loop: true,
    autoPlay: null,
    children: [],
  },
};

const SectionContainerPropsDefaults = {
  style: {
    display: [{ value: "flex" }],
    flexDirection: [{ value: "column" }],
    gap: [{ value: { value: 1.5, unit: "rem" } }],
    width: [{ value: { value: 100, unit: "%" } }],
    padding: [
      {
        value: {
          top: { value: 3, unit: "rem" },
          bottom: { value: 3, unit: "rem" },
          left: { value: 1.5, unit: "rem" },
          right: { value: 1.5, unit: "rem" },
        },
      },
    ],
  },
  props: {
    children: [],
  },
};

const inlineContainerStyle = {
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
  display: [{ value: "inline-flex" }],
  flexDirection: [{ value: "row" }],
  alignItems: [{ value: "center" }],
  justifyContent: [{ value: "center" }],
  gap: [{ value: { value: 0.5, unit: "rem" } }],
};

const createHeading = (text: string): TEditorBlock => ({
  id: generateId(),
  type: "Heading",
  data: {
    props: {
      level: "h2" as const,
      children: [
        {
          type: "InlineContainer",
          id: generateId(),
          data: {
            style: inlineContainerStyle,
            props: {
              children: [
                {
                  type: "InlineText",
                  id: generateId(),
                  data: {
                    props: { text },
                  },
                },
              ],
            },
          },
        },
      ],
    },
    style: {
      textAlign: [{ value: "center" }],
      fontWeight: [{ value: "bold" }],
      padding: [
        {
          value: {
            top: { value: 0, unit: "rem" },
            bottom: { value: 0.5, unit: "rem" },
            left: { value: 0, unit: "rem" },
            right: { value: 0, unit: "rem" },
          },
        },
      ],
    },
  },
});

const createText = (text: string): TEditorBlock => ({
  id: generateId(),
  type: "Text",
  data: {
    props: {
      value: [{ type: "paragraph", content: [{ text }] }],
    },
    style: {
      textAlign: [{ value: "center" }],
      padding: [
        {
          value: {
            top: { value: 0, unit: "rem" },
            bottom: { value: 1, unit: "rem" },
            left: { value: 0, unit: "rem" },
            right: { value: 0, unit: "rem" },
          },
        },
      ],
      fontSize: [{ value: { value: 1, unit: "rem" } }],
    },
  },
});

const instagramCarouselProviderStyle = {
  display: [{ value: "flex" }],
  flexDirection: [{ value: "column" }],
  width: [{ value: { value: 100, unit: "%" } }],
  gap: [{ value: { value: 1, unit: "rem" } }],
};

const buildInstagramCarouselDefaults = () => ({
  style: {
    gap: [{ value: { value: 0.5, unit: "rem" } }],
    justifyItems: [{ value: "center" }],
    carouselChildrenItemsPerSlide: [
      { value: 1, breakpoint: [] },
      { value: 2, breakpoint: ["md"] },
      { value: 3, breakpoint: ["lg"] },
      { value: 4, breakpoint: ["xl"] },
    ],
  },
  props: {
    orientation: "horizontal" as const,
    navigation: true,
    loop: true,
    children: [],
  },
});

const buildInstagramGalleryBlock = (
  appName: string,
  appId: string,
): TEditorBlock => {
  const sectionId = generateId();
  const lightboxId = generateId();
  const mediaContainerId = generateId();

  return {
    id: sectionId,
    type: "Container",
    data: {
      ...SectionContainerPropsDefaults,
      props: {
        children: [
          createHeading("Our work"),
          createText("A look at recent posts from Instagram."),
          {
            id: lightboxId,
            type: "Lightbox",
            data: {
              ...LightboxPropsDefaults,
              props: {
                ...LightboxPropsDefaults.props,
                children: [
                  {
                    id: mediaContainerId,
                    type: "InstagramMediaContainer",
                    metadata: {
                      instagramAppName: appName,
                      instagramAppId: appId,
                    },
                    data: {
                      ...InstagramMediaContainerPropsDefaults,
                      style: instagramGalleryGridStyle,
                      props: {
                        ...InstagramMediaContainerPropsDefaults.props,
                        take: 9,
                        children: [buildInstagramMediaCell()],
                      },
                    },
                  },
                ],
              },
            },
          },
        ],
      },
    },
  };
};

const buildInstagramCarouselBlock = (
  appName: string,
  appId: string,
): TEditorBlock => {
  const sectionId = generateId();
  const lightboxId = generateId();
  const carouselId = generateId();
  const mediaContainerId = generateId();
  const carouselDefaults = buildInstagramCarouselDefaults();

  return {
    id: sectionId,
    type: "Container",
    data: {
      ...SectionContainerPropsDefaults,
      props: {
        children: [
          createHeading("Our work"),
          createText("A look at recent posts from Instagram."),
          {
            id: mediaContainerId,
            type: "InstagramMediaContainer",
            metadata: {
              instagramAppName: appName,
              instagramAppId: appId,
            },
            data: {
              ...InstagramMediaContainerPropsDefaults,
              style: instagramCarouselProviderStyle,
              props: {
                ...InstagramMediaContainerPropsDefaults.props,
                children: [
                  {
                    id: lightboxId,
                    type: "Lightbox",
                    data: {
                      ...LightboxPropsDefaults,
                      props: {
                        ...LightboxPropsDefaults.props,
                        children: [
                          {
                            id: carouselId,
                            type: "Carousel",
                            data: {
                              ...carouselDefaults,
                              props: {
                                ...carouselDefaults.props,
                                children: [buildInstagramMediaCell()],
                              },
                            },
                          },
                        ],
                      },
                    },
                  },
                ],
              },
            },
          },
        ],
      },
    },
  };
};

export const InstagramTemplates: (
  appName: string,
  appId: string,
) => TemplatesConfiguration = (appName, appId) => ({
  InstagramGallery: {
    displayName:
      "app_instagram_admin.block.mediaContainer.displayName" satisfies AllKeys<
        InstagramAdminNamespace,
        InstagramAdminKeys
      >,
    icon: <Images />,
    category: "builder.pageBuilder.blocks.categories.content" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    allowedBuilderTypes: ["page"],
    getBlock: (): TEditorBlock => buildInstagramGalleryBlock(appName, appId),
  },
  InstagramCarousel: {
    displayName:
      "app_instagram_admin.block.carouselTemplate.displayName" satisfies AllKeys<
        InstagramAdminNamespace,
        InstagramAdminKeys
      >,
    icon: <GalleryHorizontalEnd />,
    category: "builder.pageBuilder.blocks.categories.content" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    allowedBuilderTypes: ["page"],
    getBlock: (): TEditorBlock => buildInstagramCarouselBlock(appName, appId),
  },
});
