const MAX_TOOL_RESULT_CHARS = 8_000;
const MAX_BLOCK_SCHEMA_RESULT_CHARS = 24_000;
const MAX_SEARCH_HIT_DESCRIPTION_CHARS = 240;

/** Structural trees and validation errors must stay intact so the model can self-correct. */
const UNCOMPACTED_TOOLS = new Set([
  "cloneBlockForInsert",
  "getBlocksByIds",
  "proposeDocumentOperations",
  "proposeDocumentSettings",
  "validateOperations",
  "askUser",
  "platform_askUser",
  "platform_getPage",
]);

function compactBlockSchemasPayload(result: unknown[]): string | null {
  const compacted = result.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return entry;
    }

    const record = entry as Record<string, unknown>;

    if (!Array.isArray(record.supportedStyles)) return entry;

    return {
      ...record,
      supportedStyles: record.supportedStyles.map((style) => {
        if (style && typeof style === "object" && "name" in style) {
          return { name: (style as { name: unknown }).name };
        }

        return style;
      }),
    };
  });

  const compactedRaw = JSON.stringify(compacted);

  if (compactedRaw.length <= MAX_BLOCK_SCHEMA_RESULT_CHARS) {
    return compactedRaw;
  }

  return null;
}

/** Shorten per-hit usage notes; the full text stays available via getBlockSchemas. */
function compactSearchBlocksPayload(result: unknown[]): string | null {
  const compacted = result.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return entry;
    }

    const record = entry as Record<string, unknown>;
    const description = record.description;

    if (
      typeof description !== "string" ||
      description.length <= MAX_SEARCH_HIT_DESCRIPTION_CHARS
    ) {
      return entry;
    }

    return {
      ...record,
      description: `${description.slice(0, MAX_SEARCH_HIT_DESCRIPTION_CHARS)}… (full notes in getBlockSchemas)`,
    };
  });

  const compactedRaw = JSON.stringify(compacted);

  if (compactedRaw.length <= MAX_TOOL_RESULT_CHARS) return compactedRaw;

  return null;
}

/** Keep tool transcripts from blowing up multi-iteration prompt size. */
export function compactToolResult(result: unknown, toolName?: string): string {
  const raw = JSON.stringify(result ?? null);

  if (toolName && UNCOMPACTED_TOOLS.has(toolName)) {
    return raw;
  }

  if (raw.length <= MAX_TOOL_RESULT_CHARS) return raw;

  if (toolName === "getBlockSchemas" && Array.isArray(result)) {
    const compacted = compactBlockSchemasPayload(result);

    if (compacted) return compacted;
  }

  if (toolName === "searchBlocks" && Array.isArray(result)) {
    const compacted = compactSearchBlocksPayload(result);

    if (compacted) return compacted;
  }

  return JSON.stringify({
    truncated: true,
    toolName,
    originalChars: raw.length,
    preview: raw.slice(0, MAX_TOOL_RESULT_CHARS),
    hint: "Result truncated. For section trees use cloneBlockForInsert (not truncated) then proposeDocumentOperations.",
  });
}
