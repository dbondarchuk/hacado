/**
 * Server-safe block defaults barrel for editors and Builder AI.
 * Import only from this map (or per-block defaults.ts) - never from the client
 * EditorBlocks registry. Keep in sync with defaultValue keys in `./index.tsx`.
 *
 * Prefer `./<block>/defaults.ts` when extracting; schema imports are OK when that
 * module is already pulled in by `./schema.ts` for the AI adapter.
 *
 * Some marketing/table factories require an i18n `t` in the editor; wrap them so
 * AI hydrate can call with a key-passthrough (model rewrites copy anyway).
 */
import type { I18nFn } from "@hacado/i18n";
import { AboveHeaderPropsDefaults } from "./above-header/defaults";
import { AccordionItemPropsDefaults } from "./accordion-item/defaults";
import { AccordionPropsDefaults } from "./accordion/defaults";
import { BeforeAfterPropsDefaults } from "./before-after/schema";
import { BookingConfirmationPropsDefaults as BookingConfirmationModernPropsDefaults } from "./booking-confirmation/modern/schema";
import { BookingConfirmationPropsDefaults as BookingConfirmationSimplePropsDefaults } from "./booking-confirmation/simple/schema";
import { BookingPropsDefaults as BookingModernPropsDefaults } from "./booking/modern/schema";
import { BookingPropsDefaults as BookingSimplePropsDefaults } from "./booking/simple/schema";
import { ButtonPropsDefaults } from "./button/defaults";
import { CarouselPropsDefaults } from "./carousel/schema";
import { CatalogValuePropsDefaults } from "./catalog-value/defaults";
import { ConditionalContainerPropsDefaults } from "./conditional-container/defaults";
import { ContainerPropsDefaults } from "./container/defaults";
import { CustomHTMLPropsDefaults } from "./custom-html/defaults";
import { FluidLayoutPropsDefaults } from "./fluid-layout/defaults";
import { ForeachContainerPropsDefaults } from "./foreach-container/defaults";
import { GridContainerPropsDefaults } from "./grid-container/defaults";
import { HeadingPropsDefaults } from "./heading/defaults";
import { IconPropsDefaults } from "./icon/defaults";
import { ImagePropsDefaults } from "./image/defaults";
import { InlineContainerPropsDefaults } from "./inline-container/defaults";
import { InlineTextPropsDefaults } from "./inline-text/defaults";
import { LightboxPropsDefaults } from "./lightbox/defaults";
import { LinkPropsDefaults } from "./link/schema";
import { MarketingBrowserCarouselPropsDefaults } from "./marketing-browser-carousel/schema";
import { MarketingFeatureItemPropsDefaults } from "./marketing-feature-item/schema";
import { MarketingFeaturesShowcasePropsDefaults } from "./marketing-features-showcase/schema";
import { MarketingScrollingLogosPropsDefaults } from "./marketing-scrolling-logos/schema";
import { MediaPropsDefaults } from "./media/defaults";
import { ModifyAppointmentFormPropsDefaults as ModifyAppointmentFormModernPropsDefaults } from "./modify-appointment-form/modern/schema";
import { ModifyAppointmentFormPropsDefaults as ModifyAppointmentFormSimplePropsDefaults } from "./modify-appointment-form/simple/schema";
import { PageHeroPropsDefaults } from "./page-hero/schema";
import { PageLayoutDefaultProps } from "./page-layout/defaults";
import { PhraseCyclePropsDefaults } from "./phrase-cycle/defaults";
import { PopupPropsDefaults } from "./popup/defaults";
import { RatingStarsPropsDefaults } from "./rating-stars/defaults";
import { RedirectPropsDefaults } from "./redirect/schema";
import { SpacerPropsDefaults } from "./spacer/defaults";
import { StickyBannerPropsDefaults } from "./sticky-banner/defaults";
import { TablePropsDefaults } from "./table/schema";
import { TextPropsDefaults } from "./text/defaults";
import { TypewriterTextPropsDefaults } from "./typewriter-text/defaults";
import { VideoPropsDefaults } from "./video/defaults";
import { YouTubeVideoPropsDefaults } from "./youtube-video/defaults";

const passthroughT = ((key: string) => key) as I18nFn<undefined, undefined>;

function withPassthroughT<T>(
  factory: (t: I18nFn<undefined, undefined>) => T,
): () => T {
  return () => factory(passthroughT);
}

export const EditorBlockDefaults: Record<string, unknown> = {
  Accordion: AccordionPropsDefaults,
  AccordionItem: AccordionItemPropsDefaults,
  BeforeAfter: BeforeAfterPropsDefaults,
  BookingConfirmationModern: BookingConfirmationModernPropsDefaults,
  BookingConfirmationSimple: BookingConfirmationSimplePropsDefaults,
  BookingModern: BookingModernPropsDefaults,
  BookingSimple: BookingSimplePropsDefaults,
  Button: ButtonPropsDefaults,
  Carousel: CarouselPropsDefaults,
  CatalogValue: CatalogValuePropsDefaults,
  ConditionalContainer: ConditionalContainerPropsDefaults,
  Container: ContainerPropsDefaults,
  CustomHTML: CustomHTMLPropsDefaults,
  FluidLayout: FluidLayoutPropsDefaults,
  ForeachContainer: ForeachContainerPropsDefaults,
  GridContainer: GridContainerPropsDefaults,
  Heading: HeadingPropsDefaults,
  Icon: IconPropsDefaults,
  Image: ImagePropsDefaults,
  InlineContainer: InlineContainerPropsDefaults,
  InlineText: InlineTextPropsDefaults,
  Lightbox: LightboxPropsDefaults,
  Link: LinkPropsDefaults,
  MarketingBrowserCarousel: withPassthroughT(
    MarketingBrowserCarouselPropsDefaults,
  ),
  MarketingFeatureItem: withPassthroughT(MarketingFeatureItemPropsDefaults),
  MarketingFeaturesShowcase: withPassthroughT(
    MarketingFeaturesShowcasePropsDefaults,
  ),
  MarketingScrollingLogos: withPassthroughT(
    MarketingScrollingLogosPropsDefaults,
  ),
  ModifyAppointmentFormModern: ModifyAppointmentFormModernPropsDefaults,
  ModifyAppointmentFormSimple: ModifyAppointmentFormSimplePropsDefaults,
  PageHero: PageHeroPropsDefaults,
  PageLayout: PageLayoutDefaultProps,
  PhraseCycle: PhraseCyclePropsDefaults,
  Popup: PopupPropsDefaults,
  RatingStars: RatingStarsPropsDefaults,
  Redirect: RedirectPropsDefaults,
  Spacer: SpacerPropsDefaults,
  StickyBanner: StickyBannerPropsDefaults,
  AboveHeader: AboveHeaderPropsDefaults,
  Table: withPassthroughT(TablePropsDefaults),
  Text: TextPropsDefaults,
  TypewriterText: TypewriterTextPropsDefaults,
  Video: VideoPropsDefaults,
  Media: MediaPropsDefaults,
  YouTubeVideo: YouTubeVideoPropsDefaults,
};

export {
  AboveHeaderPropsDefaults,
  AccordionItemPropsDefaults,
  AccordionPropsDefaults,
  BeforeAfterPropsDefaults,
  BookingConfirmationModernPropsDefaults,
  BookingConfirmationSimplePropsDefaults,
  BookingModernPropsDefaults,
  BookingSimplePropsDefaults,
  ButtonPropsDefaults,
  CarouselPropsDefaults,
  CatalogValuePropsDefaults,
  ConditionalContainerPropsDefaults,
  ContainerPropsDefaults,
  CustomHTMLPropsDefaults,
  FluidLayoutPropsDefaults,
  ForeachContainerPropsDefaults,
  GridContainerPropsDefaults,
  HeadingPropsDefaults,
  IconPropsDefaults,
  ImagePropsDefaults,
  InlineContainerPropsDefaults,
  InlineTextPropsDefaults,
  LightboxPropsDefaults,
  LinkPropsDefaults,
  MarketingBrowserCarouselPropsDefaults,
  MarketingFeatureItemPropsDefaults,
  MarketingFeaturesShowcasePropsDefaults,
  MarketingScrollingLogosPropsDefaults,
  MediaPropsDefaults,
  ModifyAppointmentFormModernPropsDefaults,
  ModifyAppointmentFormSimplePropsDefaults,
  PageHeroPropsDefaults,
  PageLayoutDefaultProps,
  PhraseCyclePropsDefaults,
  PopupPropsDefaults,
  RatingStarsPropsDefaults,
  RedirectPropsDefaults,
  SpacerPropsDefaults,
  StickyBannerPropsDefaults,
  TablePropsDefaults,
  TextPropsDefaults,
  TypewriterTextPropsDefaults,
  VideoPropsDefaults,
  YouTubeVideoPropsDefaults,
};
