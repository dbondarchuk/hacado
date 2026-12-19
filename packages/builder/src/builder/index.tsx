"use client";

import { UploadedFile } from "@hacado/types/assets";
import { cn } from "@hacado/ui/cn";
import { SidebarInset, SidebarProvider, useSidebar } from "@hacado/ui/sidebar";
import { useEffect, useLayoutEffect } from "react";
import { useCookies } from "react-cookie";
import { createPortal } from "react-dom";
import type { ZodTypeAny } from "zod";
import {
  EditorArgsContext,
  EditorStateProvider,
  useDispatchAction,
  useEditorStateErrors,
  useFullScreen,
  useResetDocument,
  useSetOpenInspectorDrawer,
  useSetToggleInspectorDrawer,
} from "../documents/editor/context";
import { TEditorBlock, TEditorConfiguration } from "../documents/editor/core";
import { DocumentApplyErrorBoundary } from "../documents/editor/document-apply-error-boundary";
import { ReaderDocumentBlocksDictionary } from "../documents/reader/core";
import {
  BaseZodDictionary,
  EditorDocumentBlocksDictionary,
  TemplatesConfiguration,
} from "../documents/types";
import { InspectorDrawer, SidebarTab } from "./inspector-drawer";
import { TemplatePanel } from "./template-panel";
import { PortalProvider } from "./template-panel/portal-context";
import { BuilderToolbar } from "./template-panel/toolbar/builder-toolbar";
import {
  ToolbarButtonsProvider,
  type ToolbarButtonInjection,
} from "./template-panel/toolbar/toolbar-buttons";

export type { SidebarTab } from "./inspector-drawer";
export type {
  ToolbarButtonInjection,
  ToolbarSection,
} from "./template-panel/toolbar/toolbar-buttons";

export type BuilderProps<T extends BaseZodDictionary> = {
  defaultValue?: TEditorConfiguration;
  onChange?: (value: TEditorConfiguration) => void;
  onIsValidChange?: (isValid: boolean) => void;
  args?: Record<string, any>;
  schemas: T;
  editorBlocks: EditorDocumentBlocksDictionary<T>;
  readerBlocks: ReaderDocumentBlocksDictionary<T>;
  templates?: TemplatesConfiguration;
  rootBlock: TEditorBlock;
  key?: string;
  extraTabs?: SidebarTab[];
  sidebarWidth?: number;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  canvasWrapper?: React.ComponentType<{ children: React.ReactNode }>;
  getImageBlock?: (file: UploadedFile) => TEditorBlock;
  toolbarButtons?: ToolbarButtonInjection[];
  enableModalsView?: boolean;
  modalsPanel?: React.ReactNode;
  /** Optional host schema for `block.base` (page-builder HTML id/className, etc.). */
  basePropsSchema?: ZodTypeAny;
  /** Page builder only. Email builder keeps Foreach and leaves Repeatable off. */
  enableRepeatable?: boolean;
  prepareDocument?: (document: TEditorConfiguration) => TEditorConfiguration;
};

const SIDEBAR_COOKIE_NAME = "builder-sidebar-open";

const BuilderSidebarListener = () => {
  const setToggleInspectorDrawer = useSetToggleInspectorDrawer();
  const setOpenInspectorDrawer = useSetOpenInspectorDrawer();
  const { toggleSidebar, setOpen, setOpenMobile, isMobile } = useSidebar();

  // Layout effect so the toolbar never sees a noop on the first click after load.
  useLayoutEffect(() => {
    setToggleInspectorDrawer(toggleSidebar);
    setOpenInspectorDrawer(() => {
      if (isMobile) {
        setOpenMobile(true);
        return;
      }

      setOpen(true);
    });
  }, [
    isMobile,
    setOpen,
    setOpenInspectorDrawer,
    setOpenMobile,
    setToggleInspectorDrawer,
    toggleSidebar,
  ]);

  return null;
};

const BuilderSidebarProvider = ({
  children,
  sidebarWidth,
}: {
  children: React.ReactNode;
  sidebarWidth: number;
}) => {
  const [cookies] = useCookies([SIDEBAR_COOKIE_NAME]);
  const defaultOpen = cookies[SIDEBAR_COOKIE_NAME]?.toString() === "true";

  return (
    <SidebarProvider
      cookieName={SIDEBAR_COOKIE_NAME}
      defaultOpen={defaultOpen}
      // suppressHydrationWarning for open/close state
      suppressHydrationWarning
      className={cn(
        "!bg-transparent relative flex h-full min-h-0 w-full overflow-hidden",
      )}
      style={
        {
          "--sidebar-width": `${sidebarWidth}rem`,
        } as React.CSSProperties
      }
    >
      <BuilderSidebarListener />
      {children}
    </SidebarProvider>
  );
};

const BuilderFullScreenProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const fullScreen = useFullScreen();

  const Element = (
    <div
      className={cn(
        "flex h-full min-h-0 min-w-0 w-full flex-col overflow-hidden",
        fullScreen && "fixed inset-0 z-50 pointer-events-auto bg-background",
      )}
      data-shimmer-no-children
    >
      {children}
    </div>
  );

  return fullScreen ? createPortal(Element, document.body) : Element;
};

const BuilderInternal = ({
  defaultValue,
  onChange,
  onIsValidChange,
  readerBlocks,
  args,
  key,
  extraTabs = [],
  sidebarWidth = 18,
  header,
  footer,
  canvasWrapper,
  toolbarButtons,
  modalsPanel,
}: Omit<BuilderProps<any>, "editorBlocks" | "rootBlock" | "schemas">) => {
  const resetDocument = useResetDocument();
  const dispatch = useDispatchAction();
  const errors = useEditorStateErrors();
  const isValid = Object.keys(errors).length === 0;

  useEffect(() => {
    onIsValidChange?.(isValid);
  }, [isValid, onIsValidChange]);

  useEffect(() => resetDocument(defaultValue, onChange), [key]);

  return (
    <BuilderFullScreenProvider>
      <ToolbarButtonsProvider buttons={toolbarButtons}>
        <PortalProvider>
          <BuilderToolbar args={args} />
          <DocumentApplyErrorBoundary
            onRollback={(document) => {
              dispatch({
                type: "document",
                value: { document },
              });
            }}
          >
            <BuilderSidebarProvider sidebarWidth={sidebarWidth}>
              <SidebarInset
                className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
                asDiv
              >
                <TemplatePanel
                  args={args}
                  readerBlocks={readerBlocks}
                  header={header}
                  footer={footer}
                  canvasWrapper={canvasWrapper}
                  modalsPanel={modalsPanel}
                />
              </SidebarInset>
              <InspectorDrawer
                extraTabs={extraTabs}
                sidebarWidth={sidebarWidth}
              />
            </BuilderSidebarProvider>
          </DocumentApplyErrorBoundary>
        </PortalProvider>
      </ToolbarButtonsProvider>
    </BuilderFullScreenProvider>
  );
};

export const Builder = <T extends BaseZodDictionary>({
  args,
  defaultValue,
  editorBlocks,
  rootBlock,
  getImageBlock,
  schemas,
  enableModalsView,
  basePropsSchema,
  enableRepeatable,
  prepareDocument,
  ...rest
}: BuilderProps<T>) => {
  return (
    <EditorStateProvider
      blocks={editorBlocks}
      readerBlocks={rest.readerBlocks}
      templates={rest.templates}
      rootBlock={rootBlock}
      document={defaultValue}
      schemas={schemas}
      basePropsSchema={basePropsSchema}
      getImageBlock={getImageBlock}
      enableModalsView={enableModalsView}
      enableRepeatable={enableRepeatable}
      prepareDocument={prepareDocument}
    >
      <EditorArgsContext.Provider value={args || {}}>
        <BuilderInternal args={args} defaultValue={defaultValue} {...rest} />
      </EditorArgsContext.Provider>
    </EditorStateProvider>
  );
};
