import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import {
  FormsBlocksDefaultMetadata,
  FormsEditorsDefinition,
} from "./schema.definition";

import { FileInput } from "lucide-react";

import { FormsBlocksAllowedInFooter, FormsBlocksSchema } from "./block-schemas";
import { FormBlockConfiguration, FormBlockEditor } from "./form";

export { FormsBlocksAllowedInFooter, FormsBlocksSchema };

export const FormsEditors: EditorDocumentBlocksDictionary<
  typeof FormsBlocksSchema
> = {
  Form: {
    ...FormsEditorsDefinition.Form,
    icon: <FileInput />,
    Configuration: FormBlockConfiguration,
    Editor: FormBlockEditor,

    // App-owned AI actions - declare on the block instead of the central registry.
  },
};

type FormsBlocksType = {
  [K in keyof typeof FormsBlocksSchema]: {
    schema: (typeof FormsBlocksSchema)[K];
    editor: (typeof FormsEditors)[K];
    allowedInFooter: (typeof FormsBlocksAllowedInFooter)[K];
    defaultMetadata: (
      appName: string,
      appId: string,
    ) => Record<string, unknown>;
  };
};

export const FormsBlocks = Object.fromEntries(
  Object.entries(FormsBlocksSchema).map(([key, schema]) => [
    key,
    {
      schema,
      editor: FormsEditors[key as keyof typeof FormsBlocksSchema],
      allowedInFooter:
        FormsBlocksAllowedInFooter[key as keyof typeof FormsBlocksSchema],
      defaultMetadata: FormsBlocksDefaultMetadata,
    },
  ]),
) as FormsBlocksType;
