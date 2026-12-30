/**
 * Server-safe AI capability map for page-builder blocks.
 * Keep this free of React / "use client" so Builder AI API routes can load it.
 * Mirror the `aiCapabilities` assignments in `./index.tsx`.
 */
import type {
  BlockFilterRule,
  EditorBlockAICapability,
} from "@hacado/builder/types";
import { ABOVE_HEADER_PLACEMENT } from "./above-header/document";
import {
  IMAGE_AI_CAPABILITIES,
  LAYOUT_AI_CAPABILITIES,
  MEDIA_AI_CAPABILITIES,
  TEXT_AI_CAPABILITIES,
} from "./ai-capabilities";

export type PageBlockAICatalogMeta = {
  aiCapabilities: EditorBlockAICapability[];
  tags?: string[];
  capabilities?: string[];
  allowedIn?: BlockFilterRule;
  allowedBuilderTypes?: string[];
  hideInBlocksPanel?: boolean;
  defaultMetadata?: Record<string, unknown>;
  /** Usage notes for Builder AI (Avo); same role as the editor `aiDescription`. */
  aiDescription?: string;
};

export const PAGE_BLOCK_AI_CATALOG_META: Record<
  string,
  PageBlockAICatalogMeta
> = {
  Image: { aiCapabilities: IMAGE_AI_CAPABILITIES },
  Media: { aiCapabilities: MEDIA_AI_CAPABILITIES },
  Heading: { aiCapabilities: TEXT_AI_CAPABILITIES },
  Text: { aiCapabilities: TEXT_AI_CAPABILITIES },
  PageLayout: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  Container: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  GridContainer: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  FluidLayout: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  PageHero: {
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["page-hero"],
    capabilities: ["layout", "block"],
    allowedBuilderTypes: ["page"],
  },
  ConditionalContainer: {
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    aiDescription: [
      "Renders then.children when props.condition is truthy, otherwise otherwise.children.",
      "condition is a raw JavaScript expression over the page data (e.g. `item.price > 0` when a Repeatable itemName is item), without {{ }}.",
      "Renders nothing while condition is empty, so always set it. Use only for data-dependent content; never to hide static sections.",
    ].join(" "),
  },
  ForeachContainer: {
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    aiDescription: [
      "Legacy loop wrapper kept for existing pages. For a new list, prefer Repeatable on the item block: repeatable { value, itemName, skip?, take? } as a sibling of data, not ForeachContainer.",
      "Use ForeachContainer only when editing an existing Loop Container tree. Put skip/take on Repeatable instead.",
      "props.value is a raw JavaScript expression resolving to an array, without {{ }}; a non-array shows a NOT ARRAY error.",
      "Each item is exposed under props.itemName (default `_item`); bind child text and props with {{ itemName.field }}. The 1-based position is {{ itemNameIndex }} (e.g. {{ _itemIndex }}).",
      "Children are the template for one item: add a single item layout, not one copy per item. skip/take slice the array.",
      "Only use it when the page already has list data to bind; for fixed content write the items out instead.",
    ].join(" "),
  },
  Carousel: {
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["carousel"],
    capabilities: ["carousel", "layout", "block", "container"],
    aiDescription: [
      "Shows children as slides. A Repeatable child expands into one slide per item.",
      "Prefer making the slide block Repeatable. Put skip/take on that Repeatable block when a slice is needed; do not wrap Carousel children in ForeachContainer.",
    ].join(" "),
  },
  InlineText: { aiCapabilities: TEXT_AI_CAPABILITIES },
  CatalogValue: {
    aiCapabilities: TEXT_AI_CAPABILITIES,
    aiDescription: [
      "Shows one live field of a business catalog item, so it stays in sync when the item changes. Prefer it over typing a service price, duration or name into Text.",
      "Set source (service, addon, member, package), itemId (a real id from platform_getCatalog or, for members, platform_getTeamMembers; never invented) and property:",
      "service/addon: name, description, price, duration; member: name, jobTitle, bio, email, phone; package: name, description, price.",
      "Price formatting uses showCurrency/alwaysShowCents; duration uses durationFormat/durationStyle.",
    ].join(" "),
  },
  TypewriterText: { aiCapabilities: TEXT_AI_CAPABILITIES },
  PhraseCycle: { aiCapabilities: TEXT_AI_CAPABILITIES },
  Accordion: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  AccordionItem: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  InlineContainer: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  RatingStars: {
    aiCapabilities: [],
    tags: ["rating", "stars", "icon"],
    capabilities: ["icon", "inline"],
    aiDescription: [
      "Star rating display. Styles (size, color, fill) apply to each star, not the row.",
      "props.rating is the filled value (number or {{ review.rating }}). props.totalStars is the scale (default 5, max 10).",
      "props.showUnfilledStars (default true) also renders empty outline stars; set false to show only filled stars, including a partial last star.",
    ].join(" "),
  },
  MarketingScrollingLogos: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  MarketingFeaturesShowcase: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  Table: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  MarketingBrowserCarousel: { aiCapabilities: LAYOUT_AI_CAPABILITIES },
  Popup: {
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["popup", "modal", "announcement"],
    capabilities: ["popup", "block"],
    allowedIn: { type: ["PageLayout"] },
    allowedBuilderTypes: ["page"],
    hideInBlocksPanel: true,
    aiDescription: [
      "Modal dialog for announcements or offers. Insert it as a direct child of PageLayout, never inside a section.",
      "Slots: title (one block), subtitle (one block), content (body blocks), buttons (one row container). show: always, one-time or on-click; overlay: blur or default; noClose hides the close control.",
    ].join(" "),
  },
  AboveHeader: {
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["banner", "announcement"],
    capabilities: ["banner", "block", "page-element"],
    allowedIn: { type: ["PageLayout"] },
    allowedBuilderTypes: ["page"],
    hideInBlocksPanel: true,
    defaultMetadata: { placement: ABOVE_HEADER_PLACEMENT },
    aiDescription:
      "Page-level editable content above the header. Use at most one per page; the selected header must allow content above it. Position is static or sticky, and content holds one container.",
  },
  StickyBanner: {
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["banner", "sticky", "announcement"],
    capabilities: ["banner", "block"],
    allowedIn: { type: ["PageLayout"] },
    allowedBuilderTypes: ["page"],
    hideInBlocksPanel: true,
    aiDescription: [
      "Thin notice bar pinned to the top or bottom of the viewport (props.position). Insert it as a direct child of PageLayout, never inside a section.",
      "content holds exactly one container block. show: always, one-time or on-click; showCloseButton lets visitors dismiss it. Use one banner per page.",
    ].join(" "),
  },
};
