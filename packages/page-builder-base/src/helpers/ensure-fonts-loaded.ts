"use client";

import { buildGoogleFontsUrl } from "@hacado/utils/fonts";
import { useEffect, useMemo } from "react";
import { isCatalogFontFamily } from "../style-inputs/helpers/font-family";

const loadedByDocument = new WeakMap<Document, Set<string>>();

function getLoadedSet(doc: Document): Set<string> {
  let set = loadedByDocument.get(doc);
  if (!set) {
    set = new Set();
    loadedByDocument.set(doc, set);
  }

  return set;
}

/**
 * Inject Google Fonts stylesheet links for catalog families into one or more
 * documents (parent window and/or builder iframe). Idempotent per family.
 */
export function ensureFontsLoaded(
  families: (string | undefined | null)[],
  docs: Document[],
) {
  const unique = [
    ...new Set(
      families.filter(
        (family): family is string => !!family && isCatalogFontFamily(family),
      ),
    ),
  ];

  if (unique.length === 0) return;

  for (const doc of docs) {
    if (!doc?.head) continue;

    const loaded = getLoadedSet(doc);
    const toLoad = unique.filter((family) => !loaded.has(family));

    if (toLoad.length === 0) continue;

    for (const family of toLoad) {
      const existing = doc.head.querySelector(
        `link[data-hacado-font="${CSS.escape(family)}"]`,
      );

      if (existing) {
        loaded.add(family);
        continue;
      }

      const href = buildGoogleFontsUrl(family);
      // Empty input yields `css2?&display=swap` with no `family=` params.
      if (!href.includes("family=")) continue;

      const link = doc.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.dataset.hacadoFont = family;
      doc.head.appendChild(link);
      loaded.add(family);
    }
  }
}

type DocumentFontsProps = {
  fonts: (string | undefined | null)[];
  /** Extra documents to inject into (e.g. iframe document from portal context). */
  documents?: Document[];
};

/**
 * Client helper: keep Google Fonts links in sync with fonts used in the
 * current document tree.
 */
export function useEnsureDocumentFonts(
  fonts: (string | undefined | null)[],
  documents?: Document[],
) {
  const stableFonts = useMemo(
    () =>
      [
        ...new Set(
          fonts.filter(
            (family): family is string =>
              !!family && isCatalogFontFamily(family),
          ),
        ),
      ].sort(),
    [fonts],
  );

  useEffect(() => {
    if (typeof document === "undefined") return;

    const docs = documents?.length ? documents : [document];

    ensureFontsLoaded(stableFonts, docs);
  }, [stableFonts, documents]);
}

export function DocumentFonts({ fonts, documents }: DocumentFontsProps) {
  useEnsureDocumentFonts(fonts, documents);
  return null;
}
