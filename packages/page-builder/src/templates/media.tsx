import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import { TemplatesConfiguration } from "@hacado/builder/types";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import {
  Columns3,
  GalleryHorizontal,
  GalleryHorizontalEnd,
  MonitorPlay,
  Presentation,
} from "lucide-react";
import { CarouselPropsDefaults } from "../blocks/carousel/schema";
import { GridContainerPropsDefaults } from "../blocks/grid-container/schema";
import { ImagePropsDefaults } from "../blocks/image/schema";
import { LightboxPropsDefaults } from "../blocks/lightbox/schema";
import { YouTubeVideoPropsDefaults } from "../blocks/youtube-video/schema";
import { sectionTemplatePreviewPath } from "./preview-manifest";
import {
  buildBrowserCarousel,
  buildSectionIntro,
  compositeContainer,
  sectionShell,
} from "./section-helpers";
import { SALON_IMAGES } from "./template-media";

const category =
  "builder.pageBuilder.blocks.categories.media" satisfies BaseAllKeys;

const prefix = "builder.pageBuilder.sectionDefaults.media";

const GALLERY_IMAGES = [
  SALON_IMAGES.interior,
  SALON_IMAGES.styling,
  SALON_IMAGES.nails,
  SALON_IMAGES.treatment,
  SALON_IMAGES.spa,
  SALON_IMAGES.chair,
  SALON_IMAGES.interior,
  SALON_IMAGES.styling,
];

function galleryImage(src: string, alt: string, heightRem = 12) {
  return {
    type: "Image" as const,
    id: generateId(),
    data: {
      ...ImagePropsDefaults,
      props: { src, alt, linkHref: null },
      style: {
        ...ImagePropsDefaults.style,
        width: [{ value: { value: 100, unit: "%" } }],
        height: [{ value: { value: heightRem, unit: "rem" } }],
        objectFit: [{ value: "cover" }],
        borderRadius: [{ value: { value: 8, unit: "px" } }],
      },
    },
  };
}

function masonryGalleryBlock(t: I18nFn<undefined, undefined>) {
  const alt = t(`${prefix}.galleryMasonry.imageAlt` as BaseAllKeys);
  const heights = [11, 17, 13, 19, 12, 16, 14, 18];
  const columns: TEditorBlock[][] = [[], [], []];
  GALLERY_IMAGES.forEach((src, index) => {
    columns[index % 3]!.push(
      galleryImage(src, alt, heights[index % heights.length]!),
    );
  });

  const columnBlocks = columns.map((col) =>
    compositeContainer(col, 1, {
      width: [{ value: { value: 100, unit: "%" } }],
      minWidth: [{ value: { value: 0, unit: "rem" } }],
    }),
  );

  return sectionShell([
    buildSectionIntro(t, {
      title: `${prefix}.galleryMasonry.title` as BaseAllKeys,
      body: `${prefix}.galleryMasonry.body` as BaseAllKeys,
    }),
    {
      type: "Lightbox",
      id: generateId(),
      data: {
        ...LightboxPropsDefaults,
        props: {
          ...LightboxPropsDefaults.props,
          children: [
            {
              type: "Container",
              id: generateId(),
              data: {
                ...GridContainerPropsDefaults,
                style: {
                  ...GridContainerPropsDefaults.style,
                  display: [{ value: "grid" }],
                  gridTemplateColumns: [
                    { value: "1fr" },
                    { value: "repeat(2, 1fr)", breakpoint: ["sm"] },
                    { value: "repeat(3, 1fr)", breakpoint: ["md"] },
                  ],
                  gap: [{ value: { value: 1, unit: "rem" } }],
                  alignItems: [{ value: "flex-start" }],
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
                props: { children: columnBlocks },
              },
            },
          ],
        },
      },
    },
  ]);
}

export const mediaEditorTemplates: TemplatesConfiguration = {
  BrowserCarouselSection: {
    displayName:
      "builder.pageBuilder.templates.media.browserCarouselSection" satisfies BaseAllKeys,
    icon: <Presentation />,
    category,
    previewImage: sectionTemplatePreviewPath("browser-carousel-section.png"),
    allowedBuilderTypes: ["page"],
    getBlock: (t) =>
      compositeContainer([
        buildSectionIntro(t, {
          eyebrow: `${prefix}.browserCarouselSection.eyebrow` as BaseAllKeys,
          title: `${prefix}.browserCarouselSection.title` as BaseAllKeys,
          body: `${prefix}.browserCarouselSection.body` as BaseAllKeys,
        }),
        buildBrowserCarousel(t, [
          {
            src: SALON_IMAGES.interior,
            label: t(
              `${prefix}.browserCarouselSection.slide1Label` as BaseAllKeys,
            ),
            addressBar: t(
              `${prefix}.browserCarouselSection.slide1Address` as BaseAllKeys,
            ),
          },
          {
            src: SALON_IMAGES.dashboard,
            label: t(
              `${prefix}.browserCarouselSection.slide2Label` as BaseAllKeys,
            ),
            addressBar: t(
              `${prefix}.browserCarouselSection.slide2Address` as BaseAllKeys,
            ),
          },
          {
            src: SALON_IMAGES.workspace,
            label: t(
              `${prefix}.browserCarouselSection.slide3Label` as BaseAllKeys,
            ),
            addressBar: t(
              `${prefix}.browserCarouselSection.slide3Address` as BaseAllKeys,
            ),
          },
        ]),
      ]),
  },

  VideoEmbedSection: {
    displayName:
      "builder.pageBuilder.templates.media.videoEmbedSection" satisfies BaseAllKeys,
    icon: <MonitorPlay />,
    category,
    previewImage: sectionTemplatePreviewPath("video-embed-section.png"),
    allowedBuilderTypes: ["page"],
    getBlock: (t) =>
      sectionShell([
        buildSectionIntro(t, {
          title: `${prefix}.videoEmbedSection.title` as BaseAllKeys,
          body: `${prefix}.videoEmbedSection.body` as BaseAllKeys,
        }),
        {
          type: "YouTubeVideo",
          id: generateId(),
          data: {
            ...YouTubeVideoPropsDefaults,
            props: {
              ...YouTubeVideoPropsDefaults.props,
              youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            },
          },
        },
      ]),
  },

  GalleryGrid: {
    displayName:
      "builder.pageBuilder.templates.media.galleryGrid" satisfies BaseAllKeys,
    icon: <GalleryHorizontal />,
    category,
    previewImage: sectionTemplatePreviewPath("gallery-grid.png"),
    allowedBuilderTypes: ["page"],
    getBlock: (t) => {
      const images = GALLERY_IMAGES.map((src) =>
        galleryImage(src, t(`${prefix}.galleryGrid.imageAlt` as BaseAllKeys)),
      );

      return sectionShell([
        buildSectionIntro(t, {
          title: `${prefix}.galleryGrid.title` as BaseAllKeys,
          body: `${prefix}.galleryGrid.body` as BaseAllKeys,
        }),
        {
          type: "Lightbox",
          id: generateId(),
          data: {
            ...LightboxPropsDefaults,
            props: {
              ...LightboxPropsDefaults.props,
              children: [
                {
                  type: "GridContainer",
                  id: generateId(),
                  data: {
                    ...GridContainerPropsDefaults,
                    props: { children: images },
                  },
                },
              ],
            },
          },
        },
      ]);
    },
  },

  GalleryMasonry: {
    displayName:
      "builder.pageBuilder.templates.media.galleryMasonry" as BaseAllKeys,
    icon: <Columns3 />,
    category,
    previewImage: sectionTemplatePreviewPath("gallery-masonry.png"),
    allowedBuilderTypes: ["page"],
    getBlock: (t) => masonryGalleryBlock(t),
  },

  GalleryCarousel: {
    displayName:
      "builder.pageBuilder.templates.media.galleryCarousel" satisfies BaseAllKeys,
    icon: <GalleryHorizontalEnd />,
    category,
    previewImage: sectionTemplatePreviewPath("gallery-carousel.png"),
    allowedBuilderTypes: ["page"],
    getBlock: (t) => {
      const images = GALLERY_IMAGES.map((src) =>
        galleryImage(src, t(`${prefix}.galleryGrid.imageAlt` as BaseAllKeys)),
      );

      const carouselDefaults = CarouselPropsDefaults();
      return sectionShell([
        buildSectionIntro(t, {
          title: `${prefix}.galleryGrid.title` as BaseAllKeys,
          body: `${prefix}.galleryGrid.body` as BaseAllKeys,
        }),
        {
          type: "Lightbox",
          id: generateId(),
          data: {
            ...LightboxPropsDefaults,
            props: {
              ...LightboxPropsDefaults.props,
              children: [
                {
                  type: "Carousel",
                  id: generateId(),
                  data: {
                    ...carouselDefaults,
                    props: {
                      ...carouselDefaults.props,
                      autoPlay: 5,
                      loop: true,
                      children: images,
                    },
                  },
                },
              ],
            },
          },
        },
      ]);
    },
  },
};
