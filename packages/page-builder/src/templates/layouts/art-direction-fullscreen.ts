import type { TEditorBlock } from "@hacado/builder/editor";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { imageBackgroundStyle, videoBackgroundStyle } from "../fluid-helpers";
import { compositeContainer } from "../section-helpers";
import { buttonFromLabel, headingFromText, paragraphFromText } from "./text";
import type { WebsitePackDefinition } from "./types";

// Only deliberately chosen examples use a viewport hero.
const HEROES: Record<
  string,
  { video?: string; align: "left" | "center" | "right" }
> = {
  salon: { align: "left" },
  salon_d: { align: "center" },
  tattoo_d: { align: "left" },
  photography_d: { align: "right" },
  fitness_c: { align: "left" },
  lash_b: { align: "right" },
  // This existing Pexels asset was checked: it shows an aerial ocean, an
  // appropriate ambient image for the spa direction. Coverr URLs in the
  // registry currently redirect to HTML and must not be used as video.
  spa_d: {
    align: "center",
    video:
      "https://videos.pexels.com/video-files/1409899/1409899-hd_1280_720_25fps.mp4",
  },
};

export function composeFullscreenHero(
  pack: WebsitePackDefinition,
  t: I18nFn<undefined, undefined>,
): { blocks: TEditorBlock[] } | null {
  const config = HEROES[pack.id];
  if (!config) return null;

  const key = (part: string) =>
    `builder.pageBuilder.pageTemplates.${pack.id}.home.${part}` as BaseAllKeys;

  const title = headingFromText(t(key("heroTitle")), {
    level: "h1",
    textAlign: config.align === "right" ? "left" : config.align,
    lightText: true,
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.5, unit: "rem" },
    lineHeight: { value: 1.05, unit: "" },
  });

  const description = paragraphFromText(t(key("heroSubtitle")), {
    textAlign: config.align === "right" ? "left" : config.align,
    lightText: true,
  });

  const button = buttonFromLabel(t(key("bookCta")), "/book");
  title.data.style = {
    ...title.data.style,
    textAlign: [{ value: config.align }],
    maxWidth: [{ value: { value: 48, unit: "rem" } }],
  };

  description.data.style = {
    ...description.data.style,
    textAlign: [{ value: config.align }],
    maxWidth: [{ value: { value: 34, unit: "rem" } }],
  };

  button.data.style = {
    ...button.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "0 0% 8%" }],
  };

  const background = config.video
    ? videoBackgroundStyle(pack.media.generic, config.video, {
        opacity: 62,
        fullBleed: true,
      })
    : imageBackgroundStyle(pack.media.generic, {
        opacity: 62,
        fullBleed: true,
      });

  const hero = compositeContainer([title, description, button], 1.5, {
    ...background,
    // The video element supplies its own poster. A CSS background image
    // would cover the video layer even after playback starts.
    ...(config.video ? { backgroundImage: [] } : {}),
    position: [{ value: "relative" }],
    zIndex: [{ value: 0 }],
    overflow: [{ value: "hidden" }],
    backgroundBlendMode: [{ value: "multiply" }],
    minHeight: [{ value: { value: 90, unit: "vh" } }],
    alignItems: [
      {
        value:
          config.align === "left"
            ? "flex-start"
            : config.align === "right"
              ? "flex-end"
              : "center",
      },
    ],
    justifyContent: [{ value: "center" }],
    padding: [
      {
        value: {
          top: { value: 3, unit: "rem" },
          right: { value: 2.5, unit: "rem" },
          bottom: { value: 3, unit: "rem" },
          left: { value: 2.5, unit: "rem" },
        },
      },
    ],
  });

  return { blocks: [hero] };
}
