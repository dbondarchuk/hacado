import type { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { AllKeys } from "@hacado/i18n";
import type { BuilderKeys } from "@hacado/i18n/keys";
import { MyCabinetAdminAllKeys } from "../translations/types";
import { MyCabinetBlockPropsDefaults } from "./my-cabinet/schema";

export const MyCabinetEditorsDefinition = {
  MyCabinet: {
    displayName:
      "app_my-cabinet_admin.block.displayName" satisfies MyCabinetAdminAllKeys,
    defaultValue: MyCabinetBlockPropsDefaults,
    category: "builder.pageBuilder.blocks.categories.booking" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    capabilities: ["block", "appointments"],
    tags: ["cabinet", "appointments"],
  },
} satisfies Record<string, Partial<EditorDocumentBlocksDictionary[string]>>;
