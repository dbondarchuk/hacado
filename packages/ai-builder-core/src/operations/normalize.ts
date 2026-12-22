import type {
  EditorHistoryEntry,
  TEditorBlock,
} from "@hacado/builder/editor-types";
import { generateId } from "@hacado/builder/helpers";
import { findBlockById } from "../discovery/document-structure";
import type { BuilderKind } from "../types";
import { normalizePageTextValue } from "./page-text";

type NormalizeOptions = { builder?: BuilderKind; document?: TEditorBlock };

const NATIVE_OPERATION_TYPES = new Set<EditorHistoryEntry["type"]>([
  "document",
  "delete-block",
  "clone-block",
  "add-block",
  "move-block-up",
  "move-block-down",
  "swap-block",
  "move-block",
  "set-block-data",
  "set-block-base",
  "set-block-metadata",
  "set-block-repeatable",
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

/** Preserve the previous fallback when no builder context is available. */
function coerceEmailTextPlateValue(value: unknown): unknown {
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    return [{ type: "p", children: [{ text: value }] }];
  }

  return value;
}

function normalizeBlockTreeData(
  value: unknown,
  options?: NormalizeOptions,
): unknown {
  if (!value || typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.map((item) => normalizeBlockTreeData(item, options));
  }

  const record = value as Record<string, unknown>;
  const next: Record<string, unknown> = {};

  for (const [key, nested] of Object.entries(record)) {
    next[key] = normalizeBlockTreeData(nested, options);
  }

  if (
    typeof next.type === "string" &&
    next.type === "Text" &&
    next.data &&
    typeof next.data === "object" &&
    !Array.isArray(next.data)
  ) {
    const data = next.data as Record<string, unknown>;
    const props = asRecord(data.props);

    if (
      props &&
      props.value != null &&
      (options?.builder === "page" ||
        options?.builder === "footer" ||
        options?.builder === "email" ||
        typeof props.value === "string")
    ) {
      next.data = {
        ...data,
        props: {
          ...props,
          value:
            options?.builder === "page" ||
            options?.builder === "footer" ||
            options?.builder === "email"
              ? normalizePageTextValue(props.value)
              : coerceEmailTextPlateValue(props.value),
        },
      };
    }
  }

  // Editor indexes/outline require block ids. Models often omit them.
  if (
    typeof next.type === "string" &&
    "data" in next &&
    next.data !== undefined &&
    (typeof next.id !== "string" || !String(next.id).trim())
  ) {
    next.id = generateId();
  }

  return next;
}

function normalizeSetBlockDataPayload(
  data: unknown,
  blockId: string,
  options?: NormalizeOptions,
): unknown {
  const record = asRecord(data);

  if (!record) return data;

  const props = asRecord(record.props);

  const isRichText =
    (options?.builder === "page" ||
      options?.builder === "footer" ||
      options?.builder === "email") &&
    options.document &&
    findBlockById(options.document, blockId)?.type === "Text";

  if (
    props &&
    props.value != null &&
    (isRichText || (!options?.builder && typeof props.value === "string"))
  ) {
    return {
      ...record,
      props: {
        ...props,
        value: isRichText
          ? normalizePageTextValue(props.value)
          : coerceEmailTextPlateValue(props.value),
      },
    };
  }

  return normalizeBlockTreeData(data, options);
}

function normalizeSetBlockRepeatable(
  operation: Record<string, unknown>,
): EditorHistoryEntry | null {
  const value = asRecord(operation.value);
  const blockId = String(
    operation.blockId ?? value?.blockId ?? operation.id ?? "",
  );

  if (!blockId) return null;

  const repeatable =
    "repeatable" in operation ? operation.repeatable : value?.repeatable;

  if (repeatable == null) {
    return {
      type: "set-block-repeatable",
      value: { blockId, repeatable: undefined },
    };
  }

  const record = asRecord(repeatable);
  if (!record) return null;

  const itemName =
    typeof record.itemName === "string" && record.itemName.trim()
      ? record.itemName
      : "item";

  const next: {
    value: string;
    itemName: string;
    skip?: number;
    take?: number;
  } = {
    value: String(record.value ?? ""),
    itemName,
  };

  const skip = normalizeRepeatableCount(record.skip);
  const take = normalizeRepeatableCount(record.take);
  if (skip !== undefined) next.skip = skip;
  if (take !== undefined) next.take = take;

  return {
    type: "set-block-repeatable",
    value: { blockId, repeatable: next },
  };
}

function normalizeRepeatableCount(value: unknown): number | undefined {
  if (value == null || value === "") return undefined;

  const count = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(count)) return undefined;

  return Math.trunc(count);
}

function normalizeSetBlockData(
  operation: Record<string, unknown>,
  options?: NormalizeOptions,
): EditorHistoryEntry | null {
  const value = asRecord(operation.value);
  const blockId = String(
    operation.blockId ?? value?.blockId ?? operation.id ?? "",
  );

  const data = operation.data ?? value?.data;

  if (!blockId || data == null || typeof data !== "object") {
    return null;
  }

  return {
    type: "set-block-data",
    value: {
      blockId,
      data: normalizeSetBlockDataPayload(data, blockId, options),
    },
  };
}

/**
 * Map model-invented operation aliases to native EditorHistoryEntry shapes.
 */
export function normalizeEditorOperations(
  operations: unknown[],
  options?: NormalizeOptions,
): {
  operations: EditorHistoryEntry[];
  issues: string[];
} {
  const normalized: EditorHistoryEntry[] = [];
  const issues: string[] = [];

  for (const [index, raw] of operations.entries()) {
    const operation = asRecord(raw);

    if (!operation || typeof operation.type !== "string") {
      issues.push(`operations[${index}] is not a valid editor operation`);
      continue;
    }

    if (
      NATIVE_OPERATION_TYPES.has(
        operation.type as EditorHistoryEntry["type"],
      ) &&
      "value" in operation
    ) {
      if (operation.type === "set-block-data") {
        const next = normalizeSetBlockData(operation, options);

        if (next) {
          normalized.push(next);
          continue;
        }
      }

      if (operation.type === "set-block-repeatable") {
        const next = normalizeSetBlockRepeatable(operation);

        if (next) {
          normalized.push(next);
          continue;
        }

        issues.push(
          `operations[${index}] could not be normalized to set-block-repeatable`,
        );

        continue;
      }

      if (operation.type === "add-block") {
        const value = asRecord(operation.value);

        if (value?.block) {
          normalized.push({
            type: "add-block",
            value: {
              ...(value as any),
              block: normalizeBlockTreeData(value.block, options) as any,
            },
          });

          continue;
        }
      }

      normalized.push(operation as EditorHistoryEntry);
      continue;
    }

    if (
      operation.type === "setBlockRepeatable" ||
      operation.type === "set-repeatable" ||
      operation.type === "setRepeatable" ||
      operation.type === "set-block-repeatable"
    ) {
      const next = normalizeSetBlockRepeatable(operation);

      if (!next) {
        issues.push(
          `operations[${index}] could not be normalized to set-block-repeatable`,
        );

        continue;
      }

      normalized.push(next);
      continue;
    }

    if (
      operation.type === "updateBlock" ||
      operation.type === "update-block" ||
      operation.type === "setBlockData" ||
      operation.type === "set-block-data"
    ) {
      const next = normalizeSetBlockData(operation, options);

      if (!next) {
        issues.push(
          `operations[${index}] could not be normalized to set-block-data`,
        );

        continue;
      }

      normalized.push(next);
      continue;
    }

    if (
      operation.type === "addBlock" ||
      operation.type === "add-block" ||
      operation.type === "insertBlock"
    ) {
      const value = asRecord(operation.value) ?? operation;
      const block = asRecord(value.block);

      if (!block) {
        issues.push(`operations[${index}] add-block is missing block`);
        continue;
      }

      normalized.push({
        type: "add-block",
        value: {
          block: normalizeBlockTreeData(block, options) as any,
          parentBlockId: String(value.parentBlockId ?? ""),
          parentBlockProperty: value.parentBlockProperty
            ? String(value.parentBlockProperty)
            : undefined,
          index:
            typeof value.index === "number" || value.index === "last"
              ? value.index
              : "last",
        },
      });

      continue;
    }

    if (
      operation.type === "deleteBlock" ||
      operation.type === "delete-block" ||
      operation.type === "removeBlock"
    ) {
      const value = asRecord(operation.value);
      const blockId = String(operation.blockId ?? value?.blockId ?? "");

      if (!blockId) {
        issues.push(`operations[${index}] delete-block is missing blockId`);
        continue;
      }

      normalized.push({
        type: "delete-block",
        value: { blockId },
      });

      continue;
    }

    issues.push(
      `operations[${index}] has unsupported type "${operation.type}"`,
    );
  }

  return { operations: normalized, issues };
}

export function listNativeEditorOperationTypes(): string[] {
  return [...NATIVE_OPERATION_TYPES];
}
