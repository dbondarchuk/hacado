import corpus from "./docs-corpus.generated.json";

export type DocsIndexEntry = {
  title: string;
  path: string;
  url: string;
  excerpt: string;
};

const ENTRIES: DocsIndexEntry[] = corpus as DocsIndexEntry[];

function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
}

function scoreEntry(entry: DocsIndexEntry, tokens: string[]): number {
  if (!tokens.length) return 0;

  const haystack =
    `${entry.title} ${entry.path} ${entry.excerpt}`.toLowerCase();

  let score = 0;

  for (const token of tokens) {
    if (entry.title.toLowerCase().includes(token)) score += 8;
    if (entry.path.toLowerCase().includes(token)) score += 4;
    if (haystack.includes(token)) score += 2;
  }

  return score;
}

export function searchDocs(
  query: string,
  options?: { limit?: number; offset?: number },
): { items: DocsIndexEntry[]; total: number } {
  const trimmed = query.trim();
  const tokens = tokenize(trimmed);
  const max = Math.min(30, Math.max(1, Math.floor(options?.limit ?? 10) || 10));
  const offset = Math.max(0, Math.floor(options?.offset ?? 0) || 0);

  const ranked = ENTRIES.map((entry) => ({
    entry,
    score: scoreEntry(entry, tokens.length ? tokens : [trimmed.toLowerCase()]),
  }))
    .filter((row) => row.score > 0)
    .sort(
      (a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title),
    );

  return {
    total: ranked.length,
    items: ranked.slice(offset, offset + max).map((row) => row.entry),
  };
}
