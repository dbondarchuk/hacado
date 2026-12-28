import type { BlockCatalogEntry } from "@hacado/ai-builder-core/adapters";
import { catalogFromSchemas } from "@hacado/ai-builder-core/adapters";
import type { EditorDocumentBlocksDictionary } from "@hacado/builder/types";

import {
  BlogBlocksDefaultMetadata,
  BlogEditorsDefinition,
} from "../apps/blog/blocks/schema.definition";
import {
  FormsBlocksDefaultMetadata,
  FormsEditorsDefinition,
} from "../apps/forms/blocks/schema.definition";
import {
  GiftCardStudioBlocksDefaultMetadata,
  GiftCardStudioEditorsDefinition,
} from "../apps/gift-card-studio/blocks/schema.definition";
import {
  GoogleBusinessProfileBlocksDefaultMetadata,
  GoogleBusinessProfileEditorsDefinition,
} from "../apps/google-business-profile/blocks/schema.definition";
import {
  InstagramBlocksDefaultMetadata,
  InstagramEditorsDefinition,
} from "../apps/instagram/blocks/schema.definition";
import { MyCabinetEditorsDefinition } from "../apps/my-cabinet/blocks/schema.definition";
import {
  WaitlistBlocksDefaultMetadata,
  WaitlistEditorsDefinition,
} from "../apps/waitlist/blocks/schema.definition";
import { AppsBlocksSchemas } from "./schemas";
const metadata: Record<
  string,
  {
    editors: Record<string, Partial<EditorDocumentBlocksDictionary[string]>>;
    defaultMetadata?: (name: string, id: string) => Record<string, unknown>;
  }
> = {
  blog: {
    editors: BlogEditorsDefinition,
    defaultMetadata: BlogBlocksDefaultMetadata,
  },
  forms: {
    editors: FormsEditorsDefinition,
    defaultMetadata: FormsBlocksDefaultMetadata,
  },
  "gift-card-studio": {
    editors: GiftCardStudioEditorsDefinition,
    defaultMetadata: GiftCardStudioBlocksDefaultMetadata,
  },
  instagram: {
    editors: InstagramEditorsDefinition,
    defaultMetadata: InstagramBlocksDefaultMetadata,
  },
  "google-business-profile": {
    editors: GoogleBusinessProfileEditorsDefinition,
    defaultMetadata: GoogleBusinessProfileBlocksDefaultMetadata,
  },
  "my-cabinet": { editors: MyCabinetEditorsDefinition },
  waitlist: {
    editors: WaitlistEditorsDefinition,
    defaultMetadata: WaitlistBlocksDefaultMetadata,
  },
};

export function getAppBlockCatalog(
  apps: Array<{ appId: string; appName: string }> | undefined,
  builder: "page" | "footer",
): BlockCatalogEntry[] {
  return (apps ?? []).flatMap((app) => {
    const schemas = AppsBlocksSchemas[app.appName];
    const info = metadata[app.appName];
    if (!schemas || !info) return [];

    return catalogFromSchemas({
      schemas: schemas.schemas,
      defaults: Object.fromEntries(
        Object.entries(info.editors).map(([key, editor]) => [
          key,
          editor.defaultValue,
        ]),
      ),
      meta: info.editors,
      providerName: app.appName,
    })
      .filter(
        (block) => builder !== "footer" || schemas.allowedInFooter[block.type],
      )
      .map((block) => ({
        ...block,
        defaultMetadata: info.defaultMetadata?.(app.appName, app.appId),
      }));
  });
}
