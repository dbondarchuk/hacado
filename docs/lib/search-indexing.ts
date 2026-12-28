export function isSearchIndexableDocsPath(path: string): boolean {
  return !path.startsWith("/docs/website/styles/");
}
