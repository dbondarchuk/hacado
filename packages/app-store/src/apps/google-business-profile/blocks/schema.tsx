import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { Star } from "lucide-react";
import {
  GoogleBusinessProfileBlocksAllowedInFooter,
  GoogleBusinessProfileBlocksSchema,
} from "./block-schemas";
import { GoogleReviewsContainerConfiguration } from "./reviews-container/configuration";
import { GoogleReviewsContainerEditor } from "./reviews-container/editor";
import {
  GoogleBusinessProfileBlocksDefaultMetadata,
  GoogleBusinessProfileEditorsDefinition,
} from "./schema.definition";

export {
  GoogleBusinessProfileBlocksAllowedInFooter,
  GoogleBusinessProfileBlocksSchema,
};

export const GoogleBusinessProfileEditors: EditorDocumentBlocksDictionary<
  typeof GoogleBusinessProfileBlocksSchema
> = {
  GoogleReviewsContainer: {
    ...GoogleBusinessProfileEditorsDefinition.GoogleReviewsContainer,
    icon: <Star className="text-primary" />,
    Editor: GoogleReviewsContainerEditor,
    Configuration: GoogleReviewsContainerConfiguration,
  },
};

export const GoogleBusinessProfileBlocks = Object.fromEntries(
  Object.entries(GoogleBusinessProfileEditors).map(([name, editor]) => [
    name,
    {
      schema:
        GoogleBusinessProfileBlocksSchema[
          name as keyof typeof GoogleBusinessProfileBlocksSchema
        ],
      editor,
      defaultMetadata: GoogleBusinessProfileBlocksDefaultMetadata,
      allowedInFooter:
        GoogleBusinessProfileBlocksAllowedInFooter[
          name as keyof typeof GoogleBusinessProfileBlocksAllowedInFooter
        ],
    },
  ]),
);
