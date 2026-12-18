import type { BusinessImport } from "../import-types";

export type ImportProviderId = "booksy" | "glossgenius" | "setmore" | "fresha";

export interface BusinessImportProvider {
  readonly id: ImportProviderId;
  validateUrl(input: string): URL | null;
  isSameListing(original: URL, next: URL): boolean;
  isAllowedImage(url: URL): boolean;
  parse(html: string, url: URL): BusinessImport | null;
}
