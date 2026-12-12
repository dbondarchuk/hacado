import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { AllKeys } from "@hacado/i18n";
import type { BuilderKeys } from "@hacado/i18n/keys";
import { Images } from "lucide-react";
import {
  InstagramAdminKeys,
  InstagramAdminNamespace,
} from "../translations/types";
import {
  InstagramBlocksAllowedInFooter,
  InstagramBlocksSchema,
} from "./block-schemas";
import { InstagramMediaContainerConfiguration } from "./media-container/configuration";
import { InstagramMediaContainerDefaultValue } from "./media-container/defaults";
import { InstagramMediaContainerEditor } from "./media-container/editor";

export { InstagramBlocksAllowedInFooter, InstagramBlocksSchema };

export const InstagramBlocksDefaultMetadata = (
  _appName: string,
  appId: string,
): Record<string, any> => ({
  instagramAppId: appId,
});

export const InstagramEditors: EditorDocumentBlocksDictionary<
  typeof InstagramBlocksSchema
> = {
  InstagramMediaContainer: {
    displayName:
      "app_instagram_admin.block.mediaContainer.displayName" satisfies AllKeys<
        InstagramAdminNamespace,
        InstagramAdminKeys
      >,
    icon: <Images className="text-primary" />,
    Editor: InstagramMediaContainerEditor,
    Configuration: InstagramMediaContainerConfiguration,
    defaultValue: InstagramMediaContainerDefaultValue,
    category: "builder.pageBuilder.blocks.categories.content" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    capabilities: ["content", "media", "block"],
    tags: ["instagram", "gallery", "media", "portfolio"],
    allowedBuilderTypes: ["page"],
    aiDescription: [
      "Live Instagram provider: fetches posts and puts the items array on args under props.itemName (default media). It does not repeat children itself.",
      "Use it instead of stock images when the user wants to show their own work, portfolio, or Instagram feed.",
      "Keep the defaultValue children: a Repeatable grid cell with a Media block bound to the current item. The cell must have repeatable { value: itemName, itemName } so it expands once per post.",
      'After expansion, children read the item as {{ media.* }} (renamed by props.itemName): type, url, posterUrl, alt, caption, permalink, timestamp, likes, isPhoto, isVideo, fromVideo (a video shown as its cover when props.videoDisplay is "poster"), index (1-based position, also available as {{ mediaIndex }}). Media binds props.type "{{ media.type }}", src "{{ media.url }}", poster "{{ media.posterUrl }}", alt "{{ media.alt }}".',
      "Never call platform_searchStockImages for these children or replace the bindings with fixed URLs.",
      "Settings: props.take (1-20), mediaType (both | photo | video), sort (newest | oldest | mostLiked), query (caption text or #hashtag), carousel (slides | cover; album expansion, not the Carousel block), videoDisplay (video | poster; poster shows each video as its cover image - use it with mediaType both for an all-image gallery on a reel-heavy account).",
      "Wrap the container in a Lightbox for click-to-zoom. For a sliding feed, put a Carousel inside the provider and make the slide cell Repeatable.",
    ].join(" "),
  },
};

export const InstagramBlocks = Object.fromEntries(
  Object.entries(InstagramEditors).map(([name, editor]) => [
    name,
    {
      schema: InstagramBlocksSchema[name as keyof typeof InstagramBlocksSchema],
      editor,
      defaultMetadata: InstagramBlocksDefaultMetadata,
      allowedInFooter:
        InstagramBlocksAllowedInFooter[
          name as keyof typeof InstagramBlocksAllowedInFooter
        ],
    },
  ]),
);
