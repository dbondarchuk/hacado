"use client";

import { Fragment, useMemo } from "react";

import { EditorChildren } from "@hacado/builder/blocks";
import {
  useCurrentBlock,
  useDocument,
  useSetSelectedBlockId,
} from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { usePortalContext } from "@hacado/builder/portal";
import {
  collectUsedCatalogFonts,
  DocumentFonts,
  ReplaceOriginalColors,
} from "@hacado/page-builder-base/helpers";
import { getFontFamily } from "@hacado/page-builder-base/reader";
import { COLORS, getColorStyle } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import { PageLayoutProps } from "./schema";
import { templateStylingVariables } from "./template-styling";

export const PageLayoutEditor = () => {
  const currentBlock = useCurrentBlock<PageLayoutProps>();
  const setSelectedBlockId = useSetSelectedBlockId();
  const overlayProps = useBlockEditor(currentBlock.id);
  const documentTree = useDocument();
  const { document: portalDocument } = usePortalContext();

  const usedFonts = useMemo(
    () => [
      ...collectUsedCatalogFonts(documentTree),
      ...Object.values(currentBlock?.data?.templateStyling?.fonts ?? {}),
    ],
    [documentTree, currentBlock?.data?.templateStyling?.fonts],
  );

  const fontDocuments = useMemo(() => {
    const docs: Document[] = [];
    if (typeof document !== "undefined") docs.push(document);
    if (portalDocument && portalDocument !== document) {
      docs.push(portalDocument);
    }

    return docs;
  }, [portalDocument]);

  return (
    <Fragment>
      <DocumentFonts fonts={usedFonts} documents={fontDocuments} />
      <div
        style={{
          ...templateStylingVariables(currentBlock?.data?.templateStyling),
          backgroundColor: getColorStyle(
            currentBlock?.data?.backgroundColor ?? COLORS.background.value,
          ),
          color: getColorStyle(
            currentBlock?.data?.textColor ?? COLORS.foreground.value,
          ),
          fontFamily: getFontFamily(currentBlock?.data?.fontFamily),
          fontSize: "16px",
          fontWeight: "400",
          letterSpacing: "0.15008px",
          lineHeight: "1.5",
          margin: "0",
          width: "100%",
          minHeight: "100%",
        }}
        {...overlayProps}
        onClick={() => {
          setSelectedBlockId(null);
        }}
      >
        <ReplaceOriginalColors />
        <div
          className={cn(
            "w-full flex flex-col",
            !currentBlock?.data?.fullWidth && "container mx-auto",
          )}
        >
          <EditorChildren blockId={currentBlock?.id} property="" />
        </div>
      </div>
    </Fragment>
  );
};
