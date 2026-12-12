import type {
  EditorHistoryEntry,
  TEditorBlock,
} from "@hacado/builder/editor-types";
import { REPEATABLE_ITEM_NAME_REGEX } from "@hacado/builder/helpers";
import type { BuilderSchema } from "@hacado/builder/types";
import { matchesRule } from "@hacado/builder/utils";
import type { BlockCatalogEntry } from "../adapters/types";
import { findBlockById } from "../discovery/document-structure";
import type { BuilderKind, ValidationIssue, ValidationResult } from "../types";

const PLATE_HEADING_TYPES = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

const KNOWN_ERROR_MESSAGE_HINTS: Record<string, string> = {
  "builder.pageBuilder.styleInputs.color.unknownType":
    'Invalid color value: use a theme token from getDesignTokens (e.g. "var(--value-card-color)"), HSL string (e.g. "220 14% 96%"), "transparent", or "currentColor"',
};

export type ZodIssueLike = {
  path: readonly PropertyKey[];
  message: string;
  code?: string;
  expected?: unknown;
  received?: unknown;
  values?: readonly unknown[];
  options?: readonly unknown[];
  keys?: readonly string[];
  discriminator?: string;
  note?: string;
  errors?: readonly (readonly ZodIssueLike[])[];
};

export function formatZodPath(path: readonly PropertyKey[]): string {
  let out = "";

  for (const segment of path) {
    if (typeof segment === "number") {
      out += `[${segment}]`;
    } else {
      const key = String(segment);
      out = out ? `${out}.${key}` : key;
    }
  }

  return out;
}

function joinValidationPath(prefix: string, suffix: string): string {
  if (!prefix) return suffix;
  if (!suffix) return prefix;
  if (suffix.startsWith("[")) return `${prefix}${suffix}`;

  return `${prefix}.${suffix}`;
}

function summarizeUnionBranch(branch: readonly ZodIssueLike[]): string {
  const parts: string[] = [];

  for (const sub of branch.slice(0, 2)) {
    const subPath = formatZodPath(sub.path);
    const subMessage = formatZodIssueMessage(sub);
    parts.push(subPath ? `${subPath}: ${subMessage}` : subMessage);
  }

  return parts.join("; ");
}

export function formatZodIssueMessage(issue: ZodIssueLike): string {
  const knownHint = KNOWN_ERROR_MESSAGE_HINTS[issue.message];

  if (knownHint) return knownHint;

  if (issue.code === "invalid_union") {
    const branchSummaries = Array.isArray(issue.errors)
      ? [
          ...new Set(
            issue.errors
              .map((branch) => summarizeUnionBranch(branch))
              .filter(Boolean),
          ),
        ].slice(0, 4)
      : [];

    if (issue.discriminator) {
      const base = `Invalid discriminator "${issue.discriminator}"${
        issue.note ? ` (${issue.note})` : ""
      }`;

      return branchSummaries.length
        ? `${base} — ${branchSummaries.join(" | ")}`
        : base;
    }

    if (branchSummaries.length) {
      return `Invalid union value — expected one of: ${branchSummaries.join(" | ")}`;
    }
  }

  let message = issue.message || "Invalid input";

  const allowedValues = Array.isArray(issue.values)
    ? issue.values
    : Array.isArray(issue.options)
      ? issue.options
      : undefined;

  if (allowedValues?.length && !message.includes(String(allowedValues[0]))) {
    const formatted = allowedValues
      .slice(0, 10)
      .map((value) => JSON.stringify(value))
      .join(" | ");

    message = `${message} (expected one of: ${formatted})`;
  }

  if (
    issue.code === "unrecognized_keys" &&
    Array.isArray(issue.keys) &&
    issue.keys.length &&
    !message.includes(issue.keys[0]!)
  ) {
    message = `${message} (unrecognized keys: ${issue.keys.join(", ")})`;
  }

  return message;
}

export function extractZodValidationIssues(
  zodIssues: readonly ZodIssueLike[],
  context: {
    pathPrefix: string;
    blockId?: string;
    blockType?: string;
  },
): ValidationIssue[] {
  return zodIssues.map((issue) => ({
    path: joinValidationPath(context.pathPrefix, formatZodPath(issue.path)),
    message: formatZodIssueMessage(issue),
    ...(context.blockId ? { blockId: context.blockId } : {}),
    ...(context.blockType ? { blockType: context.blockType } : {}),
    ...(issue.code ? { code: issue.code } : {}),
  }));
}

export function formatValidationIssue(issue: ValidationIssue): string {
  const scope =
    issue.blockType && issue.blockId
      ? `[${issue.blockType}#${issue.blockId}] `
      : issue.blockType
        ? `[${issue.blockType}] `
        : "";

  return issue.path
    ? `${scope}${issue.path}: ${issue.message}`
    : `${scope}${issue.message}`;
}

function plateNodesContainHeading(value: unknown): string | null {
  if (!Array.isArray(value)) return null;

  for (const node of value) {
    if (!node || typeof node !== "object") continue;

    const record = node as Record<string, unknown>;
    const type = record.type;

    if (typeof type === "string" && PLATE_HEADING_TYPES.has(type)) {
      return type;
    }

    const nested = plateNodesContainHeading(record.children);

    if (nested) return nested;
  }

  return null;
}

/** Text is body copy; titles belong in Heading blocks. */
function assertPageTextComposition(
  block: TEditorBlock,
  pathPrefix: string,
  issues: ValidationIssue[],
  catalogByType?: Map<string, BlockCatalogEntry>,
) {
  if (block.type !== "Text") return;

  const data = block.data as Record<string, unknown> | undefined;
  const props = data?.props as Record<string, unknown> | undefined;
  const headingType = plateNodesContainHeading(props?.value);

  if (!headingType) return;

  const headingHint =
    catalogByType && !catalogByType.has("InlineContainer")
      ? "props.text + props.level"
      : "props.level + InlineContainer/InlineText children";

  issues.push({
    path: joinValidationPath(pathPrefix, "props.value"),
    blockId: block.id,
    blockType: block.type,
    message: `Text must not use "${headingType}" Plate nodes - use a Heading block for titles (${headingHint})`,
  });
}

function assertAllowedChild(
  parent: TEditorBlock,
  child: TEditorBlock,
  catalogByType: Map<string, BlockCatalogEntry> | undefined,
  path: string,
  issues: ValidationIssue[],
) {
  const rule = catalogByType?.get(parent.type)?.allowedChildren;

  if (!rule) return;

  const childMeta = catalogByType?.get(child.type);
  const ok = matchesRule(
    {
      type: child.type,
      tags: childMeta?.tags,
      capabilities: childMeta?.capabilities,
    },
    rule,
  );

  if (ok) return;

  issues.push({
    path,
    blockId: child.id,
    blockType: child.type,
    message: `${parent.type} cannot contain ${child.type}. Respect allowedChildren on getBlockSchemas / getBlockRelationships (inline parents need InlineContainer/InlineText, not Text).`,
  });
}

function assertAllowedInParent(
  parent: TEditorBlock,
  child: TEditorBlock,
  catalogByType: Map<string, BlockCatalogEntry> | undefined,
  path: string,
  issues: ValidationIssue[],
) {
  const rule = catalogByType?.get(child.type)?.allowedIn;

  if (!rule) return;

  const parentMeta = catalogByType?.get(parent.type);
  const ok = matchesRule(
    {
      type: parent.type,
      tags: parentMeta?.tags,
      capabilities: parentMeta?.capabilities,
    },
    rule,
  );

  if (ok) return;

  issues.push({
    path,
    blockId: child.id,
    blockType: child.type,
    message: `${child.type} cannot be placed inside ${parent.type}. Check allowedIn on getBlockSchemas / getBlockRelationships.`,
  });
}

function isEditorBlockLike(value: unknown): value is TEditorBlock {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "type" in value &&
    "id" in value &&
    "data" in value
  );
}

function visitNestedBlockChildren(
  data: Record<string, unknown>,
  pathPrefix: string,
  onChild: (
    child: TEditorBlock,
    childPath: string,
    containerPath: string,
  ) => void,
) {
  const visitedArrays = new Set<unknown[]>();

  const visitArray = (value: unknown, arrayPath: string) => {
    if (!Array.isArray(value) || visitedArrays.has(value)) return;

    visitedArrays.add(value);

    for (const [index, item] of value.entries()) {
      if (isEditorBlockLike(item)) {
        onChild(item, `${arrayPath}[${index}]`, arrayPath);
      }
    }
  };

  visitArray(data.children, joinValidationPath(pathPrefix, "children"));
  visitArray(data.cellBlocks, joinValidationPath(pathPrefix, "cellBlocks"));

  if (Array.isArray(data.cells)) {
    for (const [cellIndex, cell] of data.cells.entries()) {
      if (cell && typeof cell === "object") {
        visitArray(
          (cell as Record<string, unknown>).children,
          joinValidationPath(pathPrefix, `cells[${cellIndex}].children`),
        );
      }
    }
  }

  for (const [key, value] of Object.entries(data)) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      "children" in value
    ) {
      visitArray(
        (value as { children?: unknown }).children,
        joinValidationPath(pathPrefix, `${key}.children`),
      );
    }
  }

  const props = data.props;

  if (props && typeof props === "object" && !Array.isArray(props)) {
    for (const [slotKey, slot] of Object.entries(
      props as Record<string, unknown>,
    )) {
      if (
        slot &&
        typeof slot === "object" &&
        !Array.isArray(slot) &&
        "children" in slot
      ) {
        visitArray(
          (slot as { children?: unknown }).children,
          joinValidationPath(pathPrefix, `props.${slotKey}.children`),
        );
      }
    }
  }
}

function validateRepeatable(
  repeatable: unknown,
  path: string,
  issues: ValidationIssue[],
  options?: {
    builder?: BuilderKind;
    blockId?: string;
    blockType?: string;
  },
) {
  if (repeatable == null) return;

  if (options?.builder === "email") {
    issues.push({
      path,
      blockId: options.blockId,
      blockType: options.blockType,
      message:
        "Repeatable is not available in the email builder. Use ForeachContainer instead.",
    });

    return;
  }

  if (
    !repeatable ||
    typeof repeatable !== "object" ||
    Array.isArray(repeatable)
  ) {
    issues.push({
      path,
      blockId: options?.blockId,
      blockType: options?.blockType,
      message:
        "repeatable must be an object with value and itemName, or omitted",
    });

    return;
  }

  const record = repeatable as Record<string, unknown>;
  const value = record.value;
  const itemName = record.itemName;

  if (typeof value !== "string" || !value.trim()) {
    issues.push({
      path: `${path}.value`,
      blockId: options?.blockId,
      blockType: options?.blockType,
      message:
        "repeatable.value must be a non-empty array expression without {{ }}",
    });
  } else if (value.includes("{{")) {
    issues.push({
      path: `${path}.value`,
      blockId: options?.blockId,
      blockType: options?.blockType,
      message: "repeatable.value is a raw expression; do not wrap it in {{ }}",
    });
  }

  if (
    typeof itemName !== "string" ||
    !REPEATABLE_ITEM_NAME_REGEX.test(itemName)
  ) {
    issues.push({
      path: `${path}.itemName`,
      blockId: options?.blockId,
      blockType: options?.blockType,
      message:
        'repeatable.itemName must be a valid identifier, e.g. "item" or "media"',
    });
  }

  for (const key of ["skip", "take"] as const) {
    const count = record[key];
    if (count == null) continue;
    if (typeof count === "number" && Number.isInteger(count) && count >= 0) {
      continue;
    }

    issues.push({
      path: `${path}.${key}`,
      blockId: options?.blockId,
      blockType: options?.blockType,
      message: `repeatable.${key} must be a non-negative integer`,
    });
  }
}

function validateBlockTree(
  block: TEditorBlock,
  schemas: BuilderSchema,
  issues: ValidationIssue[],
  catalogByType?: Map<string, BlockCatalogEntry>,
  pathPrefix = block.id,
  builder?: BuilderKind,
) {
  validateRepeatable(block.repeatable, `${pathPrefix}.repeatable`, issues, {
    builder,
    blockId: block.id,
    blockType: block.type,
  });

  const schema = schemas[block.type];

  if (!schema) {
    issues.push({
      path: pathPrefix,
      blockId: block.id,
      blockType: block.type,
      message: `Unknown block type: ${block.type}`,
    });

    return;
  }

  const parsed = schema.safeParse(block.data);

  if (!parsed.success) {
    issues.push(
      ...extractZodValidationIssues(parsed.error.issues as ZodIssueLike[], {
        pathPrefix,
        blockId: block.id,
        blockType: block.type,
      }),
    );
  }

  assertPageTextComposition(block, pathPrefix, issues, catalogByType);

  const data = block.data as Record<string, unknown> | undefined;
  if (!data) return;

  visitNestedBlockChildren(data, pathPrefix, (child, childPath, arrayPath) => {
    assertAllowedChild(block, child, catalogByType, arrayPath, issues);
    assertAllowedInParent(block, child, catalogByType, arrayPath, issues);
    validateBlockTree(
      child,
      schemas,
      issues,
      catalogByType,
      `${childPath}.data`,
      builder,
    );
  });
}

export function validateDocument(
  document: TEditorBlock,
  schemas: BuilderSchema,
  catalogByType?: Map<string, BlockCatalogEntry>,
  builder?: BuilderKind,
): ValidationResult {
  const issues: ValidationIssue[] = [];
  validateBlockTree(
    document,
    schemas,
    issues,
    catalogByType,
    document.id,
    builder,
  );

  return { valid: issues.length === 0, issues };
}

export function validateOperationsAgainstDocument(input: {
  document: TEditorBlock;
  operations: EditorHistoryEntry[];
  schemas: BuilderSchema;
  catalogByType?: Map<string, BlockCatalogEntry>;
  builder?: BuilderKind;
}): ValidationResult {
  const issues: ValidationIssue[] = [];

  for (const [index, operation] of input.operations.entries()) {
    if (!operation || typeof operation.type !== "string") {
      issues.push({
        path: `operations[${index}]`,
        message: "Operation is missing a type",
      });

      continue;
    }

    if (operation.type === "set-block-data") {
      const block = findBlockById(input.document, operation.value.blockId);

      if (!block) {
        issues.push({
          path: `operations[${index}].value.blockId`,
          blockId: operation.value.blockId,
          message: `Block not found: ${operation.value.blockId}`,
        });

        continue;
      }

      const schema = input.schemas[block.type];

      if (!schema) {
        issues.push({
          path: `operations[${index}]`,
          blockId: block.id,
          blockType: block.type,
          message: `Unknown block type: ${block.type}`,
        });

        continue;
      }

      const patch = operation.value.data as Record<string, unknown>;
      const current = (block.data ?? {}) as Record<string, unknown>;
      const merged: Record<string, unknown> = {
        ...current,
        ...patch,
      };

      // Deep-merge common nested maps so partial props/style patches validate.
      for (const key of ["props", "style", "base"]) {
        const currentNested = current[key];
        const patchNested = patch?.[key];

        if (
          currentNested &&
          typeof currentNested === "object" &&
          !Array.isArray(currentNested) &&
          patchNested &&
          typeof patchNested === "object" &&
          !Array.isArray(patchNested)
        ) {
          merged[key] = {
            ...(currentNested as Record<string, unknown>),
            ...(patchNested as Record<string, unknown>),
          };
        }
      }

      const parsed = schema.safeParse(merged);

      if (!parsed.success) {
        issues.push(
          ...extractZodValidationIssues(parsed.error.issues as ZodIssueLike[], {
            pathPrefix: `operations[${index}].value.data`,
            blockId: block.id,
            blockType: block.type,
          }),
        );
      }

      assertPageTextComposition(
        { ...block, data: merged },
        `operations[${index}].value.data`,
        issues,
        input.catalogByType,
      );

      if (patch && typeof patch === "object") {
        visitNestedBlockChildren(
          patch,
          `operations[${index}].value.data`,
          (child, childPath, arrayPath) => {
            assertAllowedChild(
              block,
              child,
              input.catalogByType,
              arrayPath,
              issues,
            );

            assertAllowedInParent(
              block,
              child,
              input.catalogByType,
              arrayPath,
              issues,
            );

            validateBlockTree(
              child,
              input.schemas,
              issues,
              input.catalogByType,
              `${childPath}.data`,
              input.builder,
            );
          },
        );
      }
    }

    if (operation.type === "add-block") {
      const parentBlockId = operation.value.parentBlockId;
      const parent = parentBlockId
        ? findBlockById(input.document, parentBlockId)
        : null;

      if (!parentBlockId) {
        issues.push({
          path: `operations[${index}].value.parentBlockId`,
          message:
            "add-block requires a non-empty parentBlockId (use a block id from getDocumentStructure, e.g. the PageLayout root id)",
        });
      } else if (!parent) {
        issues.push({
          path: `operations[${index}].value.parentBlockId`,
          message: `Parent block not found: ${parentBlockId}`,
        });
      }

      const block = operation.value.block;

      if (!block || typeof block !== "object") {
        issues.push({
          path: `operations[${index}].value.block`,
          message: "add-block is missing a block",
        });
      } else {
        if (parent) {
          assertAllowedChild(
            parent,
            block,
            input.catalogByType,
            `operations[${index}].value.parentBlockId`,
            issues,
          );

          assertAllowedInParent(
            parent,
            block,
            input.catalogByType,
            `operations[${index}].value.parentBlockId`,
            issues,
          );
        }

        // Nested children use z.any() on container schemas - walk the full tree.
        validateBlockTree(
          block,
          input.schemas,
          issues,
          input.catalogByType,
          `operations[${index}].value.block.data`,
          input.builder,
        );
      }
    }

    if (operation.type === "set-block-repeatable") {
      const block = findBlockById(input.document, operation.value.blockId);

      if (!block) {
        issues.push({
          path: `operations[${index}].value.blockId`,
          blockId: operation.value.blockId,
          message: `Block not found: ${operation.value.blockId}`,
        });
      } else {
        validateRepeatable(
          operation.value.repeatable,
          `operations[${index}].value.repeatable`,
          issues,
          {
            builder: input.builder,
            blockId: block.id,
            blockType: block.type,
          },
        );
      }
    }

    if (operation.type === "delete-block" || operation.type === "move-block") {
      const blockId = operation.value.blockId;
      const block = findBlockById(input.document, blockId);

      if (!block) {
        issues.push({
          path: `operations[${index}].value.blockId`,
          blockId,
          message: `Block not found: ${blockId}`,
        });
      }
    }

    if (
      (operation as { type?: string }).type === "document" &&
      "value" in operation &&
      operation.value &&
      typeof operation.value === "object" &&
      "document" in operation.value
    ) {
      const result = validateDocument(
        (operation.value as { document: TEditorBlock }).document,
        input.schemas,
        input.catalogByType,
        input.builder,
      );

      issues.push(...result.issues);
      continue;
    }

    if (
      operation.type !== "delete-block" &&
      operation.type !== "clone-block" &&
      operation.type !== "add-block" &&
      operation.type !== "move-block-up" &&
      operation.type !== "move-block-down" &&
      operation.type !== "swap-block" &&
      operation.type !== "move-block" &&
      operation.type !== "set-block-data" &&
      operation.type !== "set-block-base" &&
      operation.type !== "set-block-metadata" &&
      operation.type !== "set-block-repeatable"
    ) {
      issues.push({
        path: `operations[${index}]`,
        message: `Unsupported operation type: ${String((operation as { type?: string }).type)}`,
      });
    }
  }

  return { valid: issues.length === 0, issues };
}
