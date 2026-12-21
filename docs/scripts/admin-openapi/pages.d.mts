type ApiDocument = {
  paths?: object;
  tags?: readonly { name: string; description?: string }[];
};

export function getApiSections(
  document: ApiDocument,
): Array<{ name: string; slug: string; description: string }>;

export function planApiReferencePages(
  document: ApiDocument,
): Map<string, string>;

export function syncApiReferencePages(
  document: ApiDocument,
  docsDir: string,
  options?: { check?: boolean },
): boolean;
