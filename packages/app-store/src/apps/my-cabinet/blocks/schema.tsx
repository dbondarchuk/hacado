import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { MyCabinetEditorsDefinition } from "./schema.definition";

import { UserRound } from "lucide-react";

import {
  MyCabinetBlocksAllowedInFooter,
  MyCabinetBlocksSchema,
} from "./block-schemas";
import {
  MyCabinetBlockConfiguration,
  MyCabinetBlockEditor,
} from "./my-cabinet";

export { MyCabinetBlocksAllowedInFooter, MyCabinetBlocksSchema };

export const MyCabinetEditors: EditorDocumentBlocksDictionary<
  typeof MyCabinetBlocksSchema
> = {
  MyCabinet: {
    ...MyCabinetEditorsDefinition.MyCabinet,
    icon: <UserRound />,
    Configuration: MyCabinetBlockConfiguration,
    Editor: MyCabinetBlockEditor,
  },
};

export const MyCabinetBlocks = {
  MyCabinet: {
    schema: MyCabinetBlocksSchema.MyCabinet,
    editor: MyCabinetEditors.MyCabinet,
    defaultMetadata: (_appName: string, appId: string) => ({
      myCabinetAppId: appId,
    }),
    allowedInFooter: MyCabinetBlocksAllowedInFooter.MyCabinet,
  },
};
