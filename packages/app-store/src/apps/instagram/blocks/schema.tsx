import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import {
  InstagramBlocksDefaultMetadata,
  InstagramEditorsDefinition,
} from "./schema.definition";

import { Images } from "lucide-react";

import {
  InstagramBlocksAllowedInFooter,
  InstagramBlocksSchema,
} from "./block-schemas";
import { InstagramMediaContainerConfiguration } from "./media-container/configuration";

import { InstagramMediaContainerEditor } from "./media-container/editor";

export { InstagramBlocksAllowedInFooter, InstagramBlocksSchema };

export const InstagramEditors: EditorDocumentBlocksDictionary<
  typeof InstagramBlocksSchema
> = {
  InstagramMediaContainer: {
    ...InstagramEditorsDefinition.InstagramMediaContainer,
    icon: <Images className="text-primary" />,
    Editor: InstagramMediaContainerEditor,
    Configuration: InstagramMediaContainerConfiguration,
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
