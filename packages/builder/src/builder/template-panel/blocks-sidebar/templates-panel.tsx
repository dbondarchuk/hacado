"use client";

import { AllKeys, type I18nFn, useI18n } from "@hacado/i18n/client";
import { ServiceSelector } from "@hacado/ui-admin/service-selector";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@hacado/ui/alert-dialog";
import { Button } from "@hacado/ui/button";
import { useDebounce } from "@hacado/ui/hooks";
import { Input } from "@hacado/ui/input";
import { ScrollArea } from "@hacado/ui/scroll-area";
import { Switch } from "@hacado/ui/switch";
import { Search, X } from "lucide-react";
import { memo, useCallback, useMemo, useState } from "react";
import {
  useDispatchAction,
  useDocument,
  useEditorArgs,
  useTemplates,
} from "../../../documents/editor/context";
import type { TEditorConfiguration } from "../../../documents/editor/core";
import type { EditorHistoryEntry } from "../../../documents/editor/history";
import {
  isLayoutTemplate,
  isSectionTemplate,
  type LayoutTemplateContext,
  type LayoutTemplateDefinition,
  type TemplateDefinition,
} from "../../../documents/types";
import { DraggableBlockItem } from "./draggable-block-item";
import { applyLayoutContent } from "./layout-application";
import { contextForLayout } from "./layout-service-context";

type TemplatePanelMode = "section" | "layout";

const TemplatesPanelContent = memo(
  ({
    filteredTemplates,
    onApplyLayout,
  }: {
    filteredTemplates: Record<
      string,
      Array<{ type: string; config: TemplateDefinition }>
    >;
    onApplyLayout?: (type: string) => void;
  }) => {
    const tBuilder = useI18n("builder");
    const t = useI18n();

    return (
      <ScrollArea className="min-h-0 py-2 pr-2">
        {Object.keys(filteredTemplates).length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Search className="mb-3 h-12 w-12 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {tBuilder("baseBuilder.blocks.noResultsFound")}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(filteredTemplates).map(
              ([category, templateList]) => (
                <div key={category} className="space-y-3">
                  <h4 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                    {t(category as AllKeys)}
                  </h4>
                  <div className="grid grid-cols-1 gap-2">
                    {templateList.map(({ type, config }) => (
                      <DraggableBlockItem
                        key={type}
                        blockType={type}
                        isTemplate
                        variant={config.previewImage ? "card" : "list"}
                        onApplyLayout={
                          isLayoutTemplate(config) && onApplyLayout
                            ? () => onApplyLayout(type)
                            : undefined
                        }
                        blockConfig={{
                          displayName: config.displayName,
                          icon: config.icon,
                          category: config.category,
                          previewImage: config.previewImage,
                        }}
                      />
                    ))}
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </ScrollArea>
    );
  },
);

function applyLayoutToDocument(
  document: TEditorConfiguration,
  template: LayoutTemplateDefinition,
  t: I18nFn<undefined, undefined>,
  dispatchAction: (action: EditorHistoryEntry) => void,
  layoutContext: LayoutTemplateContext,
  pageSlug: unknown,
  useSuggestedStyles: boolean,
  includeChrome: boolean,
) {
  const children = template.getBlocks(
    t,
    template.packId
      ? contextForLayout(layoutContext, template.layoutKind, pageSlug)
      : undefined,
  );

  const nextDocument = applyLayoutContent(
    document,
    children,
    template,
    useSuggestedStyles,
    includeChrome,
  );

  dispatchAction({
    type: "document",
    value: { document: nextDocument },
  });
}

function useTemplateEntries(mode: TemplatePanelMode) {
  const t = useI18n();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const templates = useTemplates();

  const filteredTemplates = useMemo(() => {
    const entries = Object.entries(templates || {}).filter(([, config]) =>
      mode === "layout" ? isLayoutTemplate(config) : isSectionTemplate(config),
    );

    return entries
      .filter(([type, config]) => {
        if (!debouncedSearchQuery.trim()) return true;

        const query = debouncedSearchQuery.trim().toLocaleLowerCase();
        const name = config.displayName.toLocaleLowerCase();
        const displayName = t(config.displayName).toLocaleLowerCase();
        const category = t(config.category).toLocaleLowerCase();
        const typeLower = type.toLocaleLowerCase();
        const packId = isLayoutTemplate(config)
          ? config.packId.toLocaleLowerCase()
          : "";

        const layoutKind = isLayoutTemplate(config)
          ? config.layoutKind.toLocaleLowerCase()
          : "";

        return (
          name.includes(query) ||
          displayName.includes(query) ||
          category.includes(query) ||
          typeLower.includes(query) ||
          packId.includes(query) ||
          layoutKind.includes(query)
        );
      })
      .reduce(
        (acc, [type, config]) => {
          const category = config.category;
          if (!acc[category]) {
            acc[category] = [];
          }

          acc[category].push({ type, config });
          return acc;
        },
        {} as Record<
          string,
          Array<{ type: string; config: TemplateDefinition }>
        >,
      );
  }, [templates, t, debouncedSearchQuery, mode]);

  return { searchQuery, setSearchQuery, filteredTemplates };
}

function TemplateSearchField({
  searchQuery,
  setSearchQuery,
}: {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
}) {
  const tBuilder = useI18n("builder");
  return (
    <div className="relative mb-2">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
      <Input
        placeholder={tBuilder("baseBuilder.blocks.search")}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="pl-10 pr-10"
      />
      <Button
        variant="ghost"
        size="icon"
        className="absolute right-1 top-1/2 -translate-y-1/2 transform"
        onClick={() => setSearchQuery("")}
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}

export const TemplatesPanel = memo(() => {
  const tBuilder = useI18n("builder");
  const { searchQuery, setSearchQuery, filteredTemplates } =
    useTemplateEntries("section");

  return (
    <>
      <p className="mb-3 text-xs text-muted-foreground">
        {tBuilder("baseBuilder.blocks.templates.subtitle")}
      </p>
      <TemplateSearchField
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />
      <TemplatesPanelContent filteredTemplates={filteredTemplates} />
    </>
  );
});

TemplatesPanel.displayName = "TemplatesPanel";

export const LayoutsPanel = memo(() => {
  const tBuilder = useI18n("builder");
  const t = useI18n();
  const templates = useTemplates();
  const document = useDocument();
  const dispatchAction = useDispatchAction();
  const editorArgs = useEditorArgs();
  const layoutContext = useMemo<LayoutTemplateContext>(
    () => ({
      businessName:
        editorArgs.general?.name ||
        editorArgs.brand?.title ||
        t("install.wizard.finish.pageDefaults.legalFallbackName"),
      businessDescription: editorArgs.brand?.description,
      services: Array.isArray(editorArgs.layoutTemplateServices)
        ? editorArgs.layoutTemplateServices
        : [],
    }),
    [editorArgs, t],
  );

  const { searchQuery, setSearchQuery, filteredTemplates } =
    useTemplateEntries("layout");

  const [pendingLayoutType, setPendingLayoutType] = useState<string | null>(
    null,
  );

  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [useSuggestedStyles, setUseSuggestedStyles] = useState(false);
  const [includeChrome, setIncludeChrome] = useState(false);

  const applyLayout = useCallback(
    (type: string) => {
      const template = templates?.[type];
      if (!template || !isLayoutTemplate(template)) return;

      const selected = contextForLayout(
        layoutContext,
        "service",
        editorArgs.slug,
      ).services?.[0];

      setSelectedServiceId(
        template.layoutKind === "service" ? (selected?.id ?? "") : "",
      );

      setUseSuggestedStyles(false);
      setIncludeChrome(false);
      setPendingLayoutType(type);
    },
    [templates, document, t, dispatchAction, layoutContext, editorArgs.slug],
  );

  const confirmApplyLayout = useCallback(() => {
    if (!pendingLayoutType) return;

    const template = templates?.[pendingLayoutType];
    if (template && isLayoutTemplate(template)) {
      if (
        template.packId &&
        template.layoutKind === "service" &&
        !layoutContext.services?.some(
          (service) => service.id === selectedServiceId,
        )
      ) {
        return;
      }

      applyLayoutToDocument(
        document,
        template,
        t as I18nFn<undefined, undefined>,
        dispatchAction,
        selectedServiceId
          ? {
              ...layoutContext,
              services: layoutContext.services?.filter(
                (service) => service.id === selectedServiceId,
              ),
            }
          : layoutContext,
        editorArgs.slug,
        useSuggestedStyles,
        includeChrome,
      );
    }

    setPendingLayoutType(null);
    setSelectedServiceId("");
  }, [
    pendingLayoutType,
    templates,
    document,
    t,
    dispatchAction,
    layoutContext,
    editorArgs.slug,
    selectedServiceId,
    useSuggestedStyles,
    includeChrome,
  ]);

  const pendingTemplate = pendingLayoutType
    ? templates?.[pendingLayoutType]
    : undefined;

  const isServiceLayout =
    !!pendingTemplate &&
    isLayoutTemplate(pendingTemplate) &&
    !!pendingTemplate.packId &&
    pendingTemplate.layoutKind === "service";

  const hasContent =
    Array.isArray(document?.data?.children) &&
    document.data.children.length > 0;

  const serviceOptions = useMemo(
    () =>
      (layoutContext.services ?? []).map((service) => ({
        value: service.id,
        label: service.name,
      })),
    [layoutContext.services],
  );

  return (
    <>
      <p className="mb-3 text-xs text-muted-foreground">
        {tBuilder("baseBuilder.blocks.layouts.subtitle")}
      </p>
      <TemplateSearchField
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />
      <TemplatesPanelContent
        filteredTemplates={filteredTemplates}
        onApplyLayout={applyLayout}
      />

      <AlertDialog
        open={pendingLayoutType != null}
        onOpenChange={(open) => {
          if (!open) setPendingLayoutType(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {tBuilder(
                hasContent
                  ? "baseBuilder.blocks.layouts.replaceTitle"
                  : "baseBuilder.blocks.layouts.applyTitle",
              )}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {tBuilder(
                hasContent
                  ? "baseBuilder.blocks.layouts.replaceDescription"
                  : "baseBuilder.blocks.layouts.applyDescription",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {isServiceLayout && (
            <div className="space-y-2">
              <label htmlFor="layout-service" className="text-sm font-medium">
                {t("ui.serviceSelector.placeholder")}
              </label>
              <ServiceSelector
                id="layout-service"
                value={selectedServiceId}
                options={serviceOptions}
                onItemSelect={(value) => setSelectedServiceId(value ?? "")}
              />
              {!serviceOptions.length && (
                <p className="text-sm text-muted-foreground">
                  {t("ui.common.noResults")}
                </p>
              )}
            </div>
          )}
          {pendingTemplate &&
            isLayoutTemplate(pendingTemplate) &&
            pendingTemplate.suggestedStyles && (
              <label className="flex items-center justify-between gap-4 rounded-lg border p-4 cursor-pointer">
                <span className="space-y-1">
                  <span className="block text-sm font-medium">
                    {tBuilder("baseBuilder.blocks.layouts.suggestedStyles")}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {tBuilder(
                      "baseBuilder.blocks.layouts.suggestedStylesDescription",
                    )}
                  </span>
                </span>
                <Switch
                  checked={useSuggestedStyles}
                  onCheckedChange={setUseSuggestedStyles}
                />
              </label>
            )}
          {useSuggestedStyles &&
            pendingTemplate &&
            isLayoutTemplate(pendingTemplate) &&
            pendingTemplate.suggestedStyles && (
              <label className="flex items-center justify-between gap-4 rounded-lg border p-4 cursor-pointer">
                <span className="space-y-1">
                  <span className="block text-sm font-medium">
                    {tBuilder("baseBuilder.blocks.layouts.includeHeaderFooter")}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {tBuilder(
                      "baseBuilder.blocks.layouts.includeHeaderFooterDescription",
                    )}
                  </span>
                </span>
                <Switch
                  checked={includeChrome}
                  onCheckedChange={setIncludeChrome}
                />
              </label>
            )}
          <AlertDialogFooter>
            <AlertDialogCancel>
              {tBuilder("baseBuilder.blocks.layouts.replaceCancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isServiceLayout && !selectedServiceId}
              onClick={confirmApplyLayout}
            >
              {tBuilder(
                hasContent
                  ? "baseBuilder.blocks.layouts.replaceConfirm"
                  : "baseBuilder.blocks.layouts.applyConfirm",
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
});

LayoutsPanel.displayName = "LayoutsPanel";
