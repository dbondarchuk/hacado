"use client";

import {
  Builder,
  type SidebarTab,
  type ToolbarButtonInjection,
} from "@hacado/builder/builder";
import { TEditorConfiguration } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { Header } from "@hacado/page-builder-base/reader";
import { UploadedFile } from "@hacado/types/assets";
import { PageHeader } from "@hacado/types/pages";
import { deepMemo } from "@hacado/ui/utils";
import { useMemo } from "react";
import { PageBaseBlockPropsSchema } from "./base-props-schema";
import {
  BlockProviderRegistry,
  resolveProviders,
} from "./block-providers/editor";
import { EditorBlocks, RootBlock } from "./blocks";
import { ImagePropsDefaults } from "./blocks/image";
import { EditorPageTemplateScope } from "./blocks/page-layout/editor-template-scope";
import { ReaderBlocks } from "./blocks/reader";
import { EditorBlocksSchema } from "./blocks/schema";
import { ModalsPanel } from "./modals/modals-panel";
import { pageBuilderEditorTemplates } from "./templates";

export type {
  ToolbarButtonInjection,
  ToolbarSection,
} from "@hacado/builder/builder";

export * from "./block-providers/editor";

type PageBuilderProps = {
  value?: TEditorConfiguration;
  onChange?: (value: TEditorConfiguration) => void;
  onIsValidChange?: (isValid: boolean) => void;
  args?: Record<string, any>;
  extraTabs?: SidebarTab[];
  header?: {
    config: PageHeader;
    name: string;
    logo?: string;
  };
  footer?: React.ReactNode;
  blockRegistry?: BlockProviderRegistry<typeof EditorBlocksSchema>;
  type: "page" | "footer";
  toolbarButtons?: ToolbarButtonInjection[];
};

const getImageBlock = (file: UploadedFile) => {
  return {
    type: "Image",
    id: generateId(),
    data: {
      ...ImagePropsDefaults,
      props: {
        ...ImagePropsDefaults.props,
        src: `/assets/${file.filename}`,
        alt: file.description,
      },
    },
  };
};

export const PageBuilder = deepMemo(
  ({
    args,
    value,
    onChange,
    onIsValidChange,
    extraTabs,
    header,
    footer,
    blockRegistry,
    type,
    toolbarButtons,
  }: PageBuilderProps) => {
    const t = useI18n();
    const headerComponent = useMemo(() => {
      if (!header) return null;

      const position =
        header.config.position ?? (header.config.sticky ? "sticky" : "static");

      return (
        <Header
          name={header.name}
          logo={header.logo}
          config={header.config}
          headerId={header.config._id}
          className={position === "sticky" ? "-top-8" : undefined}
        />
      );
    }, [header]);

    const editorBlocks = useMemo(() => {
      return Object.fromEntries(
        Object.entries(EditorBlocks).filter(([key]) => {
          const block = EditorBlocks[key as keyof typeof EditorBlocks];
          return (
            !block.allowedBuilderTypes ||
            block.allowedBuilderTypes.includes(type)
          );
        }),
      );
    }, [type]);

    const resolvedBlocks = useMemo(() => {
      return resolveProviders(blockRegistry || { providers: [] });
    }, [blockRegistry]);

    const editorTemplates = useMemo(() => {
      return Object.fromEntries(
        Object.entries(pageBuilderEditorTemplates).filter(([, def]) => {
          return (
            !def.allowedBuilderTypes || def.allowedBuilderTypes.includes(type)
          );
        }),
      );
    }, [type]);

    return (
      <Builder
        defaultValue={value}
        onChange={onChange}
        onIsValidChange={onIsValidChange}
        args={args}
        templates={{
          ...editorTemplates,
          ...resolvedBlocks.templates,
        }}
        schemas={{ ...EditorBlocksSchema, ...resolvedBlocks.schemas }}
        editorBlocks={
          {
            ...editorBlocks,
            ...resolvedBlocks.editors,
          } as EditorDocumentBlocksDictionary<typeof EditorBlocksSchema>
        }
        readerBlocks={{ ...ReaderBlocks, ...resolvedBlocks.readers }}
        rootBlock={RootBlock}
        extraTabs={extraTabs}
        sidebarWidth={22}
        header={headerComponent}
        footer={footer}
        canvasWrapper={type === "page" ? EditorPageTemplateScope : undefined}
        getImageBlock={getImageBlock}
        toolbarButtons={toolbarButtons}
        enableModalsView={type === "page"}
        modalsPanel={type === "page" ? <ModalsPanel /> : undefined}
        basePropsSchema={PageBaseBlockPropsSchema}
        enableRepeatable
      />
    );
  },
);
