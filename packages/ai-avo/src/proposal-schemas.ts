import {
  appointmentAddonSchema,
  appointmentEventSchema,
  appointmentOptionSchema,
  appointmentPackageSchema,
  appointmentStatuses,
  discountSchema,
  fieldSchema,
  giftCardSchema,
  inPersonPaymentMethod,
  packageAdjustRequestSchema,
  paymentLinkPaymentMethod,
} from "@hacado/types/booking";
import { sendCommunicationRequestSchema } from "@hacado/types/communication";
import {
  configurationSchemaMap,
  type ConfigurationKey,
} from "@hacado/types/configuration";
import { customerSchema } from "@hacado/types/customers";
import { pageHeaderSchema } from "@hacado/types/pages";
import * as z from "zod";

import { PLATFORM_AGENT_IDS } from "./agents";
import {
  PAGE_HEADER_RESET_FIELDS,
  PAGE_HEADER_STYLE_NOTES,
} from "./page-header-change";
import {
  SYNCED_PAYMENT_ACTION_NOTES,
  SYNCED_PAYMENT_ACTIONS,
} from "./synced-payment-actions";

const schemaCache = new Map<string, unknown>();

/** Admin sale propose shape: generate code + payment method (not paymentId). */
const giftCardIssueProposalSchema = giftCardSchema
  .omit({ paymentId: true })
  .extend({
    code: giftCardSchema.shape.code.optional(),
    paymentMethod: z.enum(
      [...inPersonPaymentMethod, ...paymentLinkPaymentMethod],
      {
        error: "paymentMethod is required",
      },
    ),
    paymentLinkAppId: z.string().optional(),
    channel: z.enum(["email", "sms", "copy"]).optional(),
    to: z.string().optional(),
  });

type ZodJsonSchemaContext = {
  zodSchema?: { def?: { type?: string } };
  jsonSchema: Record<string, unknown>;
  path: PropertyKey[];
};

export function zodSchemaToJson(
  schema: z.ZodTypeAny,
  cacheKey?: string,
): unknown {
  if (cacheKey) {
    const cached = schemaCache.get(cacheKey);
    if (cached) return cached;
  }

  let json: unknown;

  try {
    if (
      typeof (
        z as { toJSONSchema?: (s: z.ZodTypeAny, opts?: unknown) => unknown }
      ).toJSONSchema === "function"
    ) {
      // Dates (z.coerce.date) are unrepresentable by default and throw; map them
      // to ISO datetime strings so propose tools get usable field shapes.
      json = (
        z as {
          toJSONSchema: (
            s: z.ZodTypeAny,
            opts?: {
              unrepresentable?: "throw" | "any";
              override?: (ctx: ZodJsonSchemaContext) => void;
            },
          ) => unknown;
        }
      ).toJSONSchema(schema, {
        unrepresentable: "any",
        override: (ctx) => {
          if (ctx.zodSchema?.def?.type === "date") {
            ctx.jsonSchema.type = "string";
            ctx.jsonSchema.format = "date-time";
            ctx.jsonSchema.description =
              typeof ctx.jsonSchema.description === "string"
                ? ctx.jsonSchema.description
                : "ISO datetime";
          }
        },
      });
    } else {
      json = {
        type: "object",
        description: "Schema serialization unavailable; validate server-side.",
        note: schema.description ?? schema.constructor?.name,
      };
    }
  } catch (error) {
    json = {
      type: "object",
      description: "Failed to serialize schema; validate server-side.",
      error: error instanceof Error ? error.message : String(error),
    };
  }

  if (cacheKey) {
    schemaCache.set(cacheKey, json);
  }

  return json;
}

export type ProposalSchemaBundle = {
  id: string;
  kind: "appointment" | "customer" | "catalog" | "generic";
  action?: string;
  entityType?: string;
  settingsArea?: string;
  proposeTool?: string;
  schema: unknown;
  additionalSchemas?: Record<string, { description: string; schema: unknown }>;
  notes: string[];
};

type CatalogEntityDef = {
  entityType: string;
  actions: string[];
  schema: z.ZodTypeAny;
  schemaCacheKey: string;
  additionalSchemas?: Record<
    string,
    { schema: z.ZodTypeAny; cacheKey: string; description: string }
  >;
  notes: string[];
};

const catalogEntityDefs: CatalogEntityDef[] = [
  {
    entityType: "service",
    actions: ["create", "update", "delete"],
    schema: appointmentOptionSchema,
    schemaCacheKey: "proposal.catalog.service",
    notes: [
      "payload.entityType=service, payload.action=create|update|delete.",
      "Body fields must match schema. Include id/serviceId for update/delete.",
    ],
  },
  {
    entityType: "addon",
    actions: ["create", "update", "delete"],
    schema: appointmentAddonSchema,
    schemaCacheKey: "proposal.catalog.addon",
    notes: [
      "payload.entityType=addon, payload.action=create|update|delete.",
      "Linking is not in the Zod schema: serviceIds/addServiceIds/removeServiceIds (string[]).",
      "Include id/addonId for update/delete.",
    ],
  },
  {
    entityType: "field",
    actions: ["create", "update", "delete"],
    schema: fieldSchema,
    schemaCacheKey: "proposal.catalog.field",
    notes: [
      "payload.entityType=field. Discriminated by type. Include id/fieldId for update/delete.",
    ],
  },
  {
    entityType: "discount",
    actions: ["create", "update", "delete"],
    schema: discountSchema,
    schemaCacheKey: "proposal.catalog.discount",
    notes: [
      "payload.entityType=discount, action=create|update|delete.",
      "Required create fields: name, type (percentage|amount), value, codes (string[]), enabled.",
      "For appointment-window promos use appointmentStartDate/appointmentEndDate (ISO). startDate/endDate are promo redemption windows, not appointment dates.",
      "limitTo uses options:[{id}] (services), addons:[{ids:[{id}]}], packages:[{id}] - not flat serviceIds.",
    ],
  },
  {
    entityType: "package",
    actions: ["create", "update", "delete", "sell", "adjust"],
    schema: appointmentPackageSchema,
    schemaCacheKey: "proposal.catalog.package",
    additionalSchemas: {
      adjust: {
        schema: packageAdjustRequestSchema,
        cacheKey: "proposal.catalog.package.adjust",
        description: "action=adjust on issued customerPackageId",
      },
    },
    notes: [
      "create/update/delete use main schema. sell needs packageId + customerId.",
      "adjust uses additionalSchemas.adjust plus customerPackageId.",
    ],
  },
  {
    entityType: "giftCard",
    actions: ["create", "issue", "setStatus"],
    schema: giftCardIssueProposalSchema,
    schemaCacheKey: "proposal.catalog.giftCard.issue",
    additionalSchemas: {
      setStatus: {
        schema: z.object({
          ids: z.array(z.string().min(1)).min(1),
          status: z.enum(["active", "inactive"]),
        }),
        cacheKey: "proposal.catalog.giftCard.setStatus",
        description: "action=setStatus",
      },
    },
    notes: [
      "create/issue records a plain gift card sale (no design): omit code to auto-generate; never send paymentId.",
      "When installed app tools publish a higher-priority routing hint for gift card sales, follow that hint before this catalog action.",
      "Ask how payment was made via paymentMethod (cash|in-person-card|payment-link), not for a payment id or existing payment.",
      "payment-link also needs paymentLinkAppId; when channel is email/sms also need to.",
      "setStatus uses additionalSchemas.setStatus: { ids, status }.",
    ],
  },
];

const appointmentRescheduleSchema = z.object({
  action: z.literal("reschedule"),
  appointmentId: z.string().min(1),
  dateTime: z.string().describe("ISO datetime in org timezone"),
  durationMinutes: z.number().int().positive().optional(),
  doNotNotifyCustomer: z.boolean().optional(),
});

const appointmentUpdateStatusSchema = z.object({
  action: z.literal("updateStatus"),
  appointmentId: z.string().min(1),
  status: z.enum(appointmentStatuses).exclude(["pending"]),
  doNotNotifyCustomer: z.boolean().optional(),
});

const appointmentUpdateNoteSchema = z.object({
  action: z.literal("updateNote"),
  appointmentId: z.string().min(1),
  note: z.string().optional(),
});

const appointmentReassignSchema = z.object({
  action: z.literal("reassign"),
  appointmentId: z.string().min(1),
  memberId: z.string().min(1),
  doNotNotifyCustomer: z.boolean().optional(),
});

const appointmentUpdateSchema = z.object({
  action: z.literal("update"),
  appointmentId: z.string().min(1),
  serviceId: z.string().optional(),
  memberId: z.string().optional(),
  addonsIds: z.array(z.string()).optional(),
  addAddonIds: z.array(z.string()).optional(),
  removeAddonIds: z.array(z.string()).optional(),
  fields: z.record(z.string(), z.unknown()).optional(),
  note: z.string().optional(),
  dateTime: z.string().optional(),
  totalDuration: z.number().optional(),
  totalPrice: z.number().optional(),
  doNotNotifyCustomer: z.boolean().optional(),
});

const customerUpdateEnvelopeSchema = z.object({
  action: z.literal("update"),
  customerId: z.string().min(1),
});

const paymentActionSchema = z.object({
  action: z.literal("payment"),
  paymentAction: z.enum(SYNCED_PAYMENT_ACTIONS),
  syncedPaymentId: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Inbox record id from platform_searchSyncedPayments (field id), or the value field decoded from a syncedPayment selector's __AVO_ANSWER_V1__: JSON answer. Optional when externalId is set. Omit for confirmAll.",
    ),
  appointmentId: z
    .string()
    .min(1)
    .optional()
    .describe("Required for assign and reassign"),
  customerId: z.string().min(1).optional().describe("Required for record"),
  paymentType: z
    .enum(["deposit", "rescheduleFee", "cancellationFee", "payment", "other"])
    .optional()
    .describe(
      "record: payment|other. updateAmounts: deposit|rescheduleFee|cancellationFee|payment|other",
    ),
  paymentAmount: z
    .number()
    .optional()
    .describe("Required for updateAmounts. Service portion, excluding tip."),
  tip: z
    .number()
    .optional()
    .describe("Required for updateAmounts. Use 0 to remove the tip."),
  start: z
    .string()
    .optional()
    .describe("confirmAll only. ISO start of transactionTime."),
  end: z
    .string()
    .optional()
    .describe("confirmAll only. ISO end of transactionTime."),
  externalId: z
    .string()
    .optional()
    .describe(
      "Provider capture / transaction id. For one payment, use this instead of syncedPaymentId. For confirmAll, limits the batch to that capture.",
    ),
});

const teamChangeSchema = z.discriminatedUnion("teamAction", [
  z.object({
    action: z.literal("teamChange"),
    teamAction: z.literal("invite"),
    email: z.email(),
    role: z.enum(["admin", "coordinator", "staff"]),
  }),
  z.object({
    action: z.literal("teamChange"),
    teamAction: z.literal("updateRole"),
    memberId: z.string().min(1),
    role: z.enum(["admin", "coordinator", "staff"]),
  }),
  z.object({
    action: z.literal("teamChange"),
    teamAction: z.literal("deactivate"),
    memberId: z.string().min(1),
    force: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("teamChange"),
    teamAction: z.literal("reactivate"),
    memberId: z.string().min(1),
  }),
]);

const bulkPriceSchema = z.object({
  action: z.literal("bulkPrice"),
  catalogAction: z.literal("bulkPrice").optional(),
  percentChange: z.number(),
  entityType: z.enum(["service", "addon", "both"]).optional(),
});

const settingsChangeEnvelope = z.object({
  action: z.literal("settingsChange"),
  settingsArea: z.enum(
    Object.keys(configurationSchemaMap) as [
      ConfigurationKey,
      ...ConfigurationKey[],
    ],
  ),
  data: z.record(z.string(), z.unknown()),
  merge: z
    .boolean()
    .optional()
    .describe("When true, deep-merge data into existing configuration"),
});

const appRequestEnvelope = z.object({
  app: z.string().optional().describe("Connected app name"),
  appId: z.string().optional().describe("Connected app instance id"),
  action: z.string().min(1).describe("Operation name for the app"),
});

const pageHeaderChangeEnvelope = z.object({
  action: z.literal("pageHeaderChange"),
  pageHeaderAction: z.enum(["create", "update"]),
  headerId: z
    .string()
    .min(1)
    .optional()
    .describe("Required for update when applying outside the header form"),
  data: pageHeaderSchema.partial().extend({
    name: pageHeaderSchema.shape.name.optional(),
    menu: pageHeaderSchema.shape.menu.optional(),
  }),
  resetFields: z
    .array(z.enum(PAGE_HEADER_RESET_FIELDS))
    .optional()
    .describe(
      "Fields to unset after the patch so they inherit. For saved headers, use merge:true.",
    ),
  merge: z
    .boolean()
    .optional()
    .describe(
      "When true on update, deep-merge data into the existing header (arrays replace wholesale)",
    ),
});

export const PROPOSAL_KIND_INDEX = {
  appointment: {
    actions: [
      "create",
      "reschedule",
      "updateStatus",
      "updateNote",
      "reassign",
      "update",
    ],
    proposeTools: [
      "avo_proposeCreateAppointment",
      "avo_proposeRescheduleAppointment",
      "avo_proposeUpdateAppointmentStatus",
      "avo_proposeUpdateAppointmentNote",
      "avo_proposeReassignAppointment",
      "avo_proposeUpdateAppointment",
    ],
  },
  customer: {
    actions: ["create", "update"],
    proposeTools: ["avo_proposeCreateCustomer", "avo_proposeUpdateCustomer"],
  },
  catalog: {
    entityTypes: catalogEntityDefs.map((entry) => entry.entityType),
    specialActions: ["bulkPrice"],
    proposeTools: ["avo_proposeCatalogChange"],
  },
  generic: {
    actions: [
      "sendCommunication",
      "settingsChange",
      "payment",
      "teamChange",
      "appRequest",
      "pageHeaderChange",
    ],
    proposeTools: [
      "avo_proposeSendCommunication",
      "avo_proposeSettingsChange",
      "avo_proposePaymentAction",
      "avo_proposeTeamChange",
      "avo_proposeAppRequest",
      "avo_proposePageHeaderChange",
    ],
    settingsAreas: Object.keys(configurationSchemaMap),
  },
} as const;

/** Specialist agents are not propose payloads; discover via avo_listAgents. */
export const SPECIALIST_AGENTS_INDEX = {
  tools: ["avo_listAgents", "avo_runAgent"] as const,
  platformAgentIds: PLATFORM_AGENT_IDS,
  notes: [
    "Use avo_listAgents then avo_runAgent for create/design and generative-edit specialists (platform builders and installed app agents).",
    "Use only agent ids returned by avo_listAgents; app agents use opaque ids app:{connectedAppId}:{localAgentId}.",
    "Omit id to create. Pass id (from search/list/get) to load and update an existing artifact via update*.",
    "platform:header is form-based (menu/logo/colors), not a block document. Generative redesign: avo_runAgent with id. Structured form-fill on the header editor: avo_proposePageHeaderChange.",
    "For existing artifacts, pass the agent the id for rewrite or redesign; prefer installed propose_update_* tools for small field patches.",
    "Confirm brief with platform_askUser before avo_runAgent. Share editHref after success.",
  ],
} as const;

export type GetProposalSchemasInput = {
  kind?: string;
  actions?: string[];
  entityTypes?: string[];
  settingsAreas?: string[];
  app?: string;
  appId?: string;
};

function filterByActions(
  bundles: ProposalSchemaBundle[],
  actions?: string[],
): ProposalSchemaBundle[] {
  const requested = (actions ?? [])
    .map((value) => value.trim())
    .filter(Boolean);

  if (!requested.length) return bundles;

  return bundles.filter(
    (bundle) => bundle.action && requested.includes(bundle.action),
  );
}

function appointmentBundles(): ProposalSchemaBundle[] {
  return [
    {
      id: "appointment.create",
      kind: "appointment",
      action: "create",
      proposeTool: "avo_proposeCreateAppointment",
      schema: zodSchemaToJson(
        appointmentEventSchema,
        "proposal.appointment.create",
      ),
      notes: [
        "payload.action=create. Match appointmentEventSchema field names.",
        "Optional confirmed (default true). acknowledgeUnassignedMember when needed.",
      ],
    },
    {
      id: "appointment.reschedule",
      kind: "appointment",
      action: "reschedule",
      proposeTool: "avo_proposeRescheduleAppointment",
      schema: zodSchemaToJson(
        appointmentRescheduleSchema,
        "proposal.appointment.reschedule",
      ),
      notes: [
        "dateTime required ISO. durationMinutes defaults to current appointment duration on apply.",
      ],
    },
    {
      id: "appointment.updateStatus",
      kind: "appointment",
      action: "updateStatus",
      proposeTool: "avo_proposeUpdateAppointmentStatus",
      schema: zodSchemaToJson(
        appointmentUpdateStatusSchema,
        "proposal.appointment.updateStatus",
      ),
      notes: [
        `status one of: ${appointmentStatuses.filter((status) => status !== "pending").join(", ")}.`,
      ],
    },
    {
      id: "appointment.updateNote",
      kind: "appointment",
      action: "updateNote",
      proposeTool: "avo_proposeUpdateAppointmentNote",
      schema: zodSchemaToJson(
        appointmentUpdateNoteSchema,
        "proposal.appointment.updateNote",
      ),
      notes: ["Sets staff note on the appointment."],
    },
    {
      id: "appointment.reassign",
      kind: "appointment",
      action: "reassign",
      proposeTool: "avo_proposeReassignAppointment",
      schema: zodSchemaToJson(
        appointmentReassignSchema,
        "proposal.appointment.reassign",
      ),
      notes: ["memberId is the target team member."],
    },
    {
      id: "appointment.update",
      kind: "appointment",
      action: "update",
      proposeTool: "avo_proposeUpdateAppointment",
      schema: zodSchemaToJson(
        appointmentUpdateSchema,
        "proposal.appointment.update",
      ),
      notes: [
        "Partial edit merged onto the existing appointment. addonsIds replaces; addAddonIds/removeAddonIds patch.",
      ],
    },
  ];
}

function customerBundles(): ProposalSchemaBundle[] {
  return [
    {
      id: "customer.create",
      kind: "customer",
      action: "create",
      proposeTool: "avo_proposeCreateCustomer",
      schema: zodSchemaToJson(customerSchema, "proposal.customer.create"),
      notes: ["payload.action=create. Match customerSchema fields exactly."],
    },
    {
      id: "customer.update",
      kind: "customer",
      action: "update",
      proposeTool: "avo_proposeUpdateCustomer",
      schema: zodSchemaToJson(
        customerUpdateEnvelopeSchema,
        "proposal.customer.update.envelope",
      ),
      additionalSchemas: {
        customer: {
          description:
            "Full customer body fields (apply validates with customerSchema after stripping action/customerId).",
          schema: zodSchemaToJson(
            customerSchema,
            "proposal.customer.update.body",
          ),
        },
      },
      notes: [
        "customerId required. Remaining fields must satisfy customerSchema (same as create).",
      ],
    },
  ];
}

function catalogBundles(entityTypes?: string[]): {
  bundles: ProposalSchemaBundle[];
  unknown: string[];
} {
  const requested = (entityTypes ?? [])
    .map((value) => value.trim())
    .filter(Boolean);

  const unknown: string[] = [];
  const selected =
    requested.length === 0
      ? catalogEntityDefs
      : requested.flatMap((entityType) => {
          const match = catalogEntityDefs.find(
            (entry) => entry.entityType === entityType,
          );

          if (!match) {
            unknown.push(entityType);
            return [];
          }

          return [match];
        });

  return {
    unknown,
    bundles: selected.map((entry) => {
      const additionalSchemas = entry.additionalSchemas
        ? Object.fromEntries(
            Object.entries(entry.additionalSchemas).map(([key, value]) => [
              key,
              {
                description: value.description,
                schema: zodSchemaToJson(value.schema, value.cacheKey),
              },
            ]),
          )
        : undefined;

      return {
        id: `catalog.${entry.entityType}`,
        kind: "catalog" as const,
        entityType: entry.entityType,
        action: entry.actions.join("|"),
        proposeTool: "avo_proposeCatalogChange",
        schema: zodSchemaToJson(entry.schema, entry.schemaCacheKey),
        ...(additionalSchemas ? { additionalSchemas } : {}),
        notes: entry.notes,
      };
    }),
  };
}

function settingsBundles(settingsAreas?: string[]): {
  bundles: ProposalSchemaBundle[];
  unknown: string[];
} {
  const requested = (settingsAreas ?? [])
    .map((value) => value.trim())
    .filter(Boolean);

  const unknown: string[] = [];
  const selected = requested.flatMap((area) => {
    const key = (
      area === "text-messaging" ? "textMessaging" : area
    ) as ConfigurationKey;

    if (!(key in configurationSchemaMap)) {
      unknown.push(area);
      return [];
    }

    return [key];
  });

  return {
    unknown,
    bundles: [
      {
        id: "generic.settingsChange.envelope",
        kind: "generic",
        action: "settingsChange",
        proposeTool: "avo_proposeSettingsChange",
        schema: zodSchemaToJson(
          settingsChangeEnvelope,
          "proposal.generic.settingsChange.envelope",
        ),
        notes: [
          "payload.action=settingsChange, settingsArea, data. Prefer merge=true after platform_getSettings.",
          "merge deep-merges objects; arrays are replaced wholesale (rewrite full policies[] when editing one cancellation window).",
          `Available settingsAreas: ${Object.keys(configurationSchemaMap).join(", ")}. Pass settingsAreas to load the configuration JSON schema.`,
        ],
      },
      ...selected.map((settingsArea) => ({
        id: `generic.settingsChange.${settingsArea}`,
        kind: "generic" as const,
        action: "settingsChange",
        settingsArea,
        proposeTool: "avo_proposeSettingsChange",
        schema: zodSchemaToJson(
          configurationSchemaMap[settingsArea],
          `proposal.settings.${settingsArea}`,
        ),
        notes: [
          `Read current values with platform_getSettings({ settingsArea: "${settingsArea}" }) first.`,
          `Put configuration under payload.data matching configurationSchemaMap.${settingsArea}.`,
          "Prefer merge:true. Objects deep-merge; arrays replace wholesale. Full data without merge replaces the whole area.",
        ],
      })),
    ],
  };
}

function otherGenericBundles(): ProposalSchemaBundle[] {
  return [
    {
      id: "generic.sendCommunication",
      kind: "generic",
      action: "sendCommunication",
      proposeTool: "avo_proposeSendCommunication",
      schema: zodSchemaToJson(
        sendCommunicationRequestSchema,
        "proposal.generic.sendCommunication",
      ),
      notes: [
        "Email only (channel:email). SMS/text-message is not available - do not propose it.",
        "Require subject + content (full email-builder document). Subject alone or plain text body is invalid.",
        "Exactly one of customerId or appointmentId.",
        'Before offering a template: platform_searchTemplates({ type:["email"], query }). If none match the purpose, skip template ask and go custom.',
        "If templates exist and user did not pick one: askUser template vs custom; for template use input kind emailTemplate then platform_getTemplate (subject+value → subject+content).",
        "Custom: avo_listAgents, pick the email design agent, avo_runAgent with persist:false per that agent's inputSchema; copy data.subject and data.content into the propose payload. Do not hand-author minimal Text-only documents.",
      ],
    },
    {
      id: "generic.payment",
      kind: "generic",
      action: "payment",
      proposeTool: "avo_proposePaymentAction",
      schema: zodSchemaToJson(paymentActionSchema, "proposal.generic.payment"),
      notes: SYNCED_PAYMENT_ACTION_NOTES,
    },
    {
      id: "generic.teamChange",
      kind: "generic",
      action: "teamChange",
      proposeTool: "avo_proposeTeamChange",
      schema: zodSchemaToJson(teamChangeSchema, "proposal.generic.teamChange"),
      notes: [
        "teamAction invite|updateRole|deactivate|reactivate. Schedule/brand use settingsChange.",
      ],
    },
    {
      id: "generic.appRequest",
      kind: "generic",
      action: "appRequest",
      proposeTool: "avo_proposeAppRequest",
      schema: zodSchemaToJson(
        appRequestEnvelope,
        "proposal.generic.appRequest",
      ),
      notes: [
        "Prefer installed app propose_* tools (inputSchema is the contract).",
        "Fallback: app or appId + action (the app operation name) + operation fields. Pass app/appId to this tool for AI tool schemas.",
      ],
    },
    {
      id: "generic.pageHeaderChange",
      kind: "generic",
      action: "pageHeaderChange",
      proposeTool: "avo_proposePageHeaderChange",
      schema: zodSchemaToJson(
        pageHeaderChangeEnvelope,
        "proposal.generic.pageHeaderChange",
      ),
      additionalSchemas: {
        pageHeader: {
          description: "Full page header body fields (pageHeaderSchema).",
          schema: zodSchemaToJson(
            pageHeaderSchema,
            "proposal.generic.pageHeaderChange.body",
          ),
        },
      },
      notes: [
        "Create or generative redesign: avo_listAgents → platform:header → avo_runAgent (pass id to update).",
        "Use this propose tool for structured field patches and form fill on /dashboard/pages/headers.",
        "On surface page-header: use context.summary.menu as the current menu; put the full updated menu in data.menu. Set headerId from context.entityId.",
        "Off the form: platform_listPageChrome then platform_getPageHeader({ headerId }) before update. Never ask the user to paste menu JSON when those are available.",
        "pageHeaderAction create|update. For update set headerId + prefer merge:true. Arrays (menu) replace wholesale - return the full menu with the edited item.",
        "Create requires name + menu under data. Colors use themeColorPresets / HSL / transparent / currentColor.",
        ...PAGE_HEADER_STYLE_NOTES,
      ],
    },
  ];
}

function bulkPriceBundle(): ProposalSchemaBundle {
  return {
    id: "catalog.bulkPrice",
    kind: "catalog",
    action: "bulkPrice",
    proposeTool: "avo_proposeCatalogChange",
    schema: zodSchemaToJson(bulkPriceSchema, "proposal.catalog.bulkPrice"),
    notes: [
      "action/catalogAction=bulkPrice with percentChange. Optional entityType service|addon|both.",
    ],
  };
}

/**
 * Resolve proposal JSON schemas for Avo propose tools.
 * Empty filters return the index only (no large schema dumps).
 */
export function getProposalSchemas(input: GetProposalSchemasInput = {}): {
  index: typeof PROPOSAL_KIND_INDEX;
  agents: typeof SPECIALIST_AGENTS_INDEX;
  usage: string;
  schemas: ProposalSchemaBundle[];
  unknown: {
    kind?: string;
    actions: string[];
    entityTypes: string[];
    settingsAreas: string[];
  };
  appsHint: string;
} {
  const kind = input.kind?.trim();
  const hasDetailFilter = Boolean(
    kind ||
      input.actions?.length ||
      input.entityTypes?.length ||
      input.settingsAreas?.length ||
      input.app ||
      input.appId,
  );

  if (!hasDetailFilter) {
    return {
      index: PROPOSAL_KIND_INDEX,
      agents: SPECIALIST_AGENTS_INDEX,
      usage:
        "Call again with kind and action/entityTypes/settingsAreas (and optionally app/appId) before proposing. Use only returned schema fields - never invent aliases. For create/design and generative-edit specialists see agents (avo_listAgents / avo_runAgent with optional id).",
      schemas: [],
      unknown: { actions: [], entityTypes: [], settingsAreas: [] },
      appsHint:
        "For connected apps, pass app or appId to load installed AI tool inputSchemas, or use the app's propose_* tools directly.",
    };
  }

  if (kind && !(kind in PROPOSAL_KIND_INDEX)) {
    return {
      index: PROPOSAL_KIND_INDEX,
      agents: SPECIALIST_AGENTS_INDEX,
      usage: "Unknown kind. Use appointment|customer|catalog|generic.",
      schemas: [],
      unknown: {
        kind,
        actions: [],
        entityTypes: [],
        settingsAreas: [],
      },
      appsHint: "",
    };
  }

  const schemas: ProposalSchemaBundle[] = [];
  const unknown = {
    actions: [] as string[],
    entityTypes: [] as string[],
    settingsAreas: [] as string[],
  };

  // Shortcuts when kind is omitted but a scoped filter is present.
  const inferredKind =
    kind ||
    (input.entityTypes?.length
      ? "catalog"
      : input.settingsAreas?.length
        ? "generic"
        : input.app || input.appId
          ? "generic"
          : "");

  if (!inferredKind) {
    return {
      index: PROPOSAL_KIND_INDEX,
      agents: SPECIALIST_AGENTS_INDEX,
      usage:
        "Pass kind (appointment|customer|catalog|generic) plus action/entityTypes/settingsAreas as needed.",
      schemas: [],
      unknown: { actions: [], entityTypes: [], settingsAreas: [] },
      appsHint: "Pass app or appId to include installed app AI tool schemas.",
    };
  }

  if (inferredKind === "appointment") {
    const bundles = filterByActions(appointmentBundles(), input.actions);
    schemas.push(...bundles);

    for (const action of input.actions ?? []) {
      if (!bundles.some((bundle) => bundle.action === action)) {
        unknown.actions.push(action);
      }
    }
  }

  if (inferredKind === "customer") {
    const bundles = filterByActions(customerBundles(), input.actions);
    schemas.push(...bundles);

    for (const action of input.actions ?? []) {
      if (!bundles.some((bundle) => bundle.action === action)) {
        unknown.actions.push(action);
      }
    }
  }

  if (inferredKind === "catalog") {
    const actions = input.actions ?? [];
    const onlyBulk = actions.length === 1 && actions[0] === "bulkPrice";

    if (onlyBulk) {
      schemas.push(bulkPriceBundle());
    } else if (input.entityTypes?.length) {
      const { bundles, unknown: unknownEntities } = catalogBundles(
        input.entityTypes,
      );

      schemas.push(...bundles);
      unknown.entityTypes.push(...unknownEntities);

      if (actions.includes("bulkPrice")) {
        schemas.push(bulkPriceBundle());
      }
    } else {
      schemas.push({
        id: "catalog.index",
        kind: "catalog",
        proposeTool: "avo_proposeCatalogChange",
        schema: {
          type: "object",
          description: "Pass entityTypes to load Zod JSON schemas.",
          properties: {
            entityType: {
              type: "string",
              enum: [...PROPOSAL_KIND_INDEX.catalog.entityTypes],
            },
            action: { type: "string" },
          },
          required: ["entityType", "action"],
        },
        notes: [
          `entityTypes: ${PROPOSAL_KIND_INDEX.catalog.entityTypes.join(", ")}. specialActions: bulkPrice.`,
          'Call again with entityTypes:[...] (or actions:["bulkPrice"]).',
        ],
      });
    }
  }

  if (inferredKind === "generic") {
    const actions = input.actions ?? [];
    const wantsSettings =
      !actions.length ||
      actions.includes("settingsChange") ||
      Boolean(input.settingsAreas?.length);

    if (wantsSettings) {
      const { bundles, unknown: unknownAreas } = settingsBundles(
        input.settingsAreas,
      );

      schemas.push(...bundles);
      unknown.settingsAreas.push(...unknownAreas);
    }

    const other = filterByActions(
      otherGenericBundles(),
      actions.length ? actions : undefined,
    );

    schemas.push(...other);

    for (const action of actions) {
      if (
        action !== "settingsChange" &&
        !other.some((bundle) => bundle.action === action)
      ) {
        unknown.actions.push(action);
      }
    }
  }

  if (
    (input.app || input.appId) &&
    !schemas.some((entry) => entry.id === "generic.appRequest")
  ) {
    schemas.push(
      ...otherGenericBundles().filter(
        (bundle) => bundle.action === "appRequest",
      ),
    );
  }

  return {
    index: PROPOSAL_KIND_INDEX,
    agents: SPECIALIST_AGENTS_INDEX,
    usage:
      "Build propose payloads from these schemas only. Prefer matching proposeTool. For apps, prefer app propose_* tools / apps[] schemas. For create/design and generative-edit specialists use agents.tools (avo_listAgents / avo_runAgent with optional id), not propose_* schemas.",
    schemas,
    unknown,
    appsHint:
      input.app || input.appId
        ? "See apps[] from the tool result for installed AI tool inputSchemas."
        : "Pass app or appId to include installed app AI tool schemas.",
  };
}
