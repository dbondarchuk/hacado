import type { AIToolDefinition, BuilderKind } from "../types";

const TEXT_MESSAGE_TOOL_NAMES = new Set([
  "getDocumentSettings",
  "getTemplateArgs",
  "proposeDocumentSettings",
]);

/** Page/footer-only (catalog Google fonts are not used in email builder). */
const PAGE_FOOTER_ONLY_TOOL_NAMES = new Set(["searchFonts"]);

/** Builder/editor-only tools (platform tools come from @hacado/ai-tools). */
export const BUILDER_AI_TOOL_DEFINITIONS: AIToolDefinition[] = [
  {
    name: "searchBlocks",
    ui: {
      label: "Searching blocks…",
      labelKey: "builder.ai.tools.searchingBlocks",
    },
    description:
      "Search available blocks for the current builder. Returns lightweight metadata, not full schemas.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        category: { type: "string" },
        limit: { type: "number" },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "getBlockSchemas",
    ui: {
      label: "Loading block schemas…",
      labelKey: "builder.ai.tools.loadingSchemas",
    },
    description:
      "Retrieve props schemas + defaultValue (+ defaultMetadata) for block types. Read prop JSON Schema description fields. Returns supportedStyles, allowedIn, and allowedChildren (nesting rules). Style value schemas are NOT inlined. Required before proposing props: use only schema fields + defaultValue shape - never invent aliases. Heading/Button children must follow allowedChildren (inline only - never nest Text). For style values call searchStyleProperties / getStyleSchema.",
    inputSchema: {
      type: "object",
      properties: {
        blockTypes: {
          type: "array",
          items: { type: "string" },
        },
      },
      required: ["blockTypes"],
      additionalProperties: false,
    },
  },
  {
    name: "getBlockRelationships",
    ui: {
      label: "Checking block relationships…",
      labelKey: "builder.ai.tools.loadingRelationships",
    },
    description:
      'Retrieve parent/child hierarchy rules for block types: allowedIn (where the block may be placed) and allowedChildren (which child types/capabilities may nest under it). Heading/Button/Link only allow children with capability "inline" (InlineContainer, InlineText, Icon, …) - never Text.',
    inputSchema: {
      type: "object",
      properties: {
        blockTypes: {
          type: "array",
          items: { type: "string" },
        },
      },
      required: ["blockTypes"],
      additionalProperties: false,
    },
  },
  {
    name: "searchStyleProperties",
    ui: {
      label: "Searching styles…",
      labelKey: "builder.ai.tools.searchingStyles",
    },
    description:
      "Search style property names for the current builder. Pass blockType to limit results to styles that block supports (from getBlockSchemas.supportedStyles).",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        blockType: { type: "string" },
        limit: { type: "number" },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "getStyleSchema",
    ui: {
      label: "Loading style schemas…",
      labelKey: "builder.ai.tools.loadingStyles",
    },
    description:
      'Retrieve JSON schemas for specific style properties (not returned by getBlockSchemas). Prefer names from getBlockSchemas.supportedStyles. Pass blockType to ensure the block supports them. Call before custom style overrides; values are variant arrays ({ value, breakpoint?, state? }[]), not bare CSS strings. breakpoint/state must be arrays of schema tokens (e.g. ["max-md"]), never strings like "mobile". Inside loops (ForeachContainer, Instagram gallery) a variant may add expressions: { [fieldPath]: code } next to value to compute it per item. Path "" is the whole value, e.g. { value: "auto", expressions: { "": \'mediaIndex % 3 === 1 ? "20rem" : "14rem"\' } } for height; nested fields use dotted paths into value, e.g. { top: "`${mediaIndex}rem`" } for padding, { x: "mediaIndex % 2 ? 20 : 80" } for objectPosition, "functions.0.values.0" for transform. value stays required as the fallback. Code is JavaScript-like (members, operators, ternaries, template literals); for varied looks use the seeded helpers random(seed), randomInt(min, max, seed), pick(list, seed) (stable per seed, e.g. `${randomInt(12, 24, mediaIndex)}rem`; there is no Math.random); each result must fit that field\'s schema (a CSS string like "12rem" is accepted for dimensions). Not available for customCss/content.',
    inputSchema: {
      type: "object",
      properties: {
        properties: {
          type: "array",
          items: { type: "string" },
        },
        blockType: { type: "string" },
      },
      required: ["properties"],
      additionalProperties: false,
    },
  },
  {
    name: "getDesignTokens",
    ui: {
      label: "Loading design tokens…",
      labelKey: "builder.ai.tools.loadingTokens",
    },
    description:
      'Retrieve allowed design tokens (color: var(--value-*-color); font: PRIMARY/SECONDARY/TERTIARY + system stacks). Call on create/design/redesign before inventing styles. Pair with platform_getBusinessProfile({ needs: ["branding"] }) for org-specific choices. Prefer brand font tokens over catalog family names; for catalog accents call searchFonts and use an exact returned family. Never invent hex colors.',
    inputSchema: {
      type: "object",
      properties: {
        categories: {
          type: "array",
          items: { type: "string" },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "searchFonts",
    ui: {
      label: "Searching fonts…",
      labelKey: "builder.ai.tools.searchingFonts",
    },
    description:
      'Search the Google Fonts catalog for page/footer fontFamily accents. Prefer brand tokens from getDesignTokens (PRIMARY/SECONDARY/TERTIARY) first. When a catalog font is needed, call searchFonts and use an exact returned "family" string as fontFamily value - never invent or guess family names. Optional category filter: sans-serif, serif, display, handwriting, monospace.',
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        category: { type: "string" },
        limit: { type: "number" },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "getDocumentStructure",
    ui: {
      label: "Inspecting the document…",
      labelKey: "builder.ai.tools.inspectingDocument",
    },
    description:
      "Retrieve a compact outline of the current document. Includes repeatable { value, itemName } when a block repeats.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "getSelectedBlocks",
    ui: {
      label: "Inspecting the selection…",
      labelKey: "builder.ai.tools.inspectingSelection",
    },
    description:
      "Retrieve the currently selected blocks and ancestors, including data, metadata, and repeatable when set.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "getBlocksByIds",
    ui: {
      label: "Loading blocks…",
      labelKey: "builder.ai.tools.loadingBlocks",
    },
    description:
      "Fetch full block payloads (including nested data, metadata, and repeatable) for specific ids from the document outline. Use after getDocumentStructure when cloning or editing an existing section.",
    inputSchema: {
      type: "object",
      properties: {
        blockIds: {
          type: "array",
          items: { type: "string" },
        },
      },
      required: ["blockIds"],
      additionalProperties: false,
    },
  },
  {
    name: "cloneBlockForInsert",
    ui: {
      label: "Cloning a section…",
      labelKey: "builder.ai.tools.cloningBlock",
    },
    description:
      "Deep-clone a block subtree with fresh ids, ready for add-block. Returns parentBlockId and suggested sibling index (after the source). Prefer this over inventing section trees from schemas when mirroring an existing section (e.g. services → addons).",
    inputSchema: {
      type: "object",
      properties: {
        blockId: { type: "string" },
      },
      required: ["blockId"],
      additionalProperties: false,
    },
  },
  {
    name: "getDocumentSettings",
    ui: {
      label: "Loading document settings…",
      labelKey: "builder.ai.tools.loadingSettings",
    },
    description:
      "Retrieve host-form document settings (page title/slug/description/keywords/headerId/footerId, email name/subject, text-message name/value, footer name). For available headers/footers call platform_listPageChrome. Not preloaded in context.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "getTemplateArgs",
    ui: {
      label: "Loading template variables…",
      labelKey: "builder.ai.tools.loadingTemplateArgs",
    },
    description:
      'Retrieve Mustache template argument roots/paths and sample preview values for the current document (includes installed-app extras like waitlistEntry when present). Formatted Date/DateTime values are listed once as a root path; use formatting.dateTime keys (sms, short, full, date, time, ...) in Mustache, e.g. {{dateTime.sms}}. Tags may also hold safe JS-style logic expressions over these paths when plain paths are not enough, e.g. {{ addons.length > 1 ? "add-ons" : "add-on" }} or a section {{#addons.length > 0}}…{{/addons.length > 0}} (closing tag repeats the expression; do not start an expression with ! # ^ / > & { =, write {{ (!canceled) }}). Prefer plain paths when they suffice. Link roots may include websiteUrl, manageLink, bookingLink, leaveWaitlistLink, paymentLink, reviewLink. Other paths are valid query values.',
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "searchDesignPatterns",
    ui: {
      label: "Searching design patterns…",
      labelKey: "builder.ai.tools.searchingPatterns",
    },
    description:
      "Search real design patterns from the live document sections and/or built-in templates. Returns real block trees to clone/adapt - never invent skinny patterns.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        limit: { type: "number" },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "getBlockAICapabilities",
    ui: {
      label: "Loading block actions…",
      labelKey: "builder.ai.tools.loadingCapabilities",
    },
    description: "List AI actions available for a block type.",
    inputSchema: {
      type: "object",
      properties: {
        blockType: { type: "string" },
      },
      required: ["blockType"],
      additionalProperties: false,
    },
  },
  {
    name: "proposeDocumentOperations",
    ui: {
      label: "Preparing proposed changes…",
      labelKey: "builder.ai.tools.proposingChanges",
    },
    description:
      'Propose native editor history operations. Use set-block-data / set-block-repeatable / add-block / delete-block / move-block shapes with a value object. Example set-block-data: { type:"set-block-data", value:{ blockId, data } }. Example set-block-repeatable: { type:"set-block-repeatable", value:{ blockId, repeatable:{ value:"media", itemName:"post", skip:0, take:3 } } }. Pass repeatable: undefined to clear Repeatable. On add-block, a page/footer block may include repeatable as a sibling of data, including optional skip and take. Prefer Repeatable over ForeachContainer for new page/footer lists, including slices. For mirroring a section: cloneBlockForInsert → edit cloned copy text → add-block with parentBlockId/index from the clone result. Do not use updateBlock.',
    inputSchema: {
      type: "object",
      properties: {
        summary: { type: "string" },
        operations: {
          type: "array",
          items: { type: "object" },
        },
      },
      required: ["summary", "operations"],
      additionalProperties: false,
    },
  },
  {
    name: "proposeDocumentSettings",
    ui: {
      label: "Preparing document settings…",
      labelKey: "builder.ai.tools.proposingSettings",
    },
    description:
      'Propose host-form document settings outside the block tree. Pages: title, slug, description, keywords, and optionally headerId/footerId from platform_listPageChrome. Page title must NOT include brand/site suffixes (no "| Studio Name") - the host appends those. Derive slug from the short page title. Emails: name (admin label) and subject (Mustache when useful). Text messages: name (admin label) and value (Mustache SMS body). Footers: name. Required on create/design/redesign. Page slug may need user confirmation. Can combine with proposeDocumentOperations in the same turn (not for text-message).',
    inputSchema: {
      type: "object",
      properties: {
        summary: { type: "string" },
        settings: {
          type: "object",
          properties: {
            name: { type: "string" },
            title: { type: "string" },
            slug: { type: "string" },
            description: { type: "string" },
            keywords: { type: "string" },
            subject: { type: "string" },
            value: { type: "string" },
            headerId: { type: "string" },
            footerId: { type: "string" },
          },
          additionalProperties: false,
        },
      },
      required: ["summary", "settings"],
      additionalProperties: false,
    },
  },
  {
    name: "validateOperations",
    ui: {
      label: "Validating changes…",
      labelKey: "builder.ai.tools.validatingChanges",
    },
    description: "Validate proposed document operations against live schemas.",
    inputSchema: {
      type: "object",
      properties: {
        operations: {
          type: "array",
          items: { type: "object" },
        },
      },
      required: ["operations"],
      additionalProperties: false,
    },
  },
];

const EMAIL_PROPOSE_DOCUMENT_OPERATIONS =
  'Propose native editor history operations. Use set-block-data / add-block / delete-block / move-block shapes with a value object. Example set-block-data: { type:"set-block-data", value:{ blockId, data } }. For mirroring a section: cloneBlockForInsert → edit cloned copy text → add-block with parentBlockId/index from the clone result. Do not use updateBlock. Email lists use ForeachContainer, not Repeatable.';

const EMAIL_STYLE_SCHEMA_LOOPS =
  "Inside loops (ForeachContainer) a variant may add expressions:";

const PAGE_STYLE_SCHEMA_LOOPS =
  "Inside Repeatable blocks (and ForeachContainer) a variant may add expressions:";

export function toolsForBuilder(builder: BuilderKind): AIToolDefinition[] {
  if (builder === "text-message") {
    return BUILDER_AI_TOOL_DEFINITIONS.filter((tool) =>
      TEXT_MESSAGE_TOOL_NAMES.has(tool.name),
    );
  }

  const tools =
    builder === "email"
      ? BUILDER_AI_TOOL_DEFINITIONS.filter(
          (tool) => !PAGE_FOOTER_ONLY_TOOL_NAMES.has(tool.name),
        )
      : BUILDER_AI_TOOL_DEFINITIONS;

  if (builder === "email") {
    return tools.map((tool) => {
      if (tool.name === "proposeDocumentOperations") {
        return { ...tool, description: EMAIL_PROPOSE_DOCUMENT_OPERATIONS };
      }

      if (tool.name === "getStyleSchema") {
        return {
          ...tool,
          description: tool.description.replace(
            "Inside loops (ForeachContainer, Instagram gallery) a variant may add expressions:",
            EMAIL_STYLE_SCHEMA_LOOPS,
          ),
        };
      }

      return tool;
    });
  }

  return tools.map((tool) => {
    if (tool.name === "getStyleSchema") {
      return {
        ...tool,
        description: tool.description.replace(
          "Inside loops (ForeachContainer, Instagram gallery) a variant may add expressions:",
          PAGE_STYLE_SCHEMA_LOOPS,
        ),
      };
    }

    if (tool.name === "getBlockSchemas") {
      return {
        ...tool,
        description: `${tool.description} On page and footer builders, Repeatable is a sibling of data: { value, itemName, skip?, take? }. It is not a props field. Prefer Repeatable over ForeachContainer for new lists, including slices.`,
      };
    }

    return tool;
  });
}
