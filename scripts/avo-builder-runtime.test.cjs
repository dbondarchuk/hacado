const assert = require("node:assert/strict");
const { build } = require("esbuild");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");

test("core builder exports load without app registrations, editor components, or custom conditions", async () => {
  for (const suffix of ["", "/server"]) {
    const result = await build({
      stdin: {
        contents: `
          export { createPageBuilderAIAdapter } from "@hacado/ai-builder-page${suffix}";
          export { createEmailBuilderAIAdapter } from "@hacado/ai-builder-email${suffix}";
        `,
        resolveDir: path.resolve(__dirname, ".."),
      },
      bundle: true,
      platform: "node",
      format: "cjs",
      target: "node22",
      write: false,
      metafile: true,
    });

    const forbidden = Object.keys(result.metafile.inputs).filter((file) =>
      /^apps\/|packages\/app-store\/|packages\/ui(?:-admin(?:-kit)?)?\/|\/configuration\.tsx$|\/editor\.tsx$/.test(
        file.replaceAll("\\", "/"),
      ),
    );
    assert.deepEqual(forbidden, []);

    const filename = path.resolve(__dirname, "core-builder-smoke.cjs");
    const compiled = new Module(filename, module);
    compiled.filename = filename;
    compiled.paths = Module._nodeModulePaths(__dirname);
    compiled.require = (id) => {
      assert.ok(id !== "next" && !id.startsWith("next/"), id);
      return require(id);
    };
    compiled._compile(result.outputFiles[0].text, filename);
    assert.ok(
      compiled.exports
        .createPageBuilderAIAdapter({ builder: "page" })
        .getSchemas().Heading,
    );
    assert.ok(
      compiled.exports.createEmailBuilderAIAdapter().getSchemas().Heading,
    );
  }
});

test("worker builders expose usable core and app schemas without browser or Next.js imports", async () => {
  const result = await build({
    stdin: {
      contents: `
        import { createPageBuilderAIAdapter as createAdapter } from "@hacado/ai-builder-page/server";
        import { getAppBlockCatalog } from "@hacado/app-store/blocks/ai-catalog";
        export const createPageBuilderAIAdapter = ({apps, builder}) => createAdapter({builder, additionalBlocks: getAppBlockCatalog(apps, builder)});
        export { createEmailBuilderAIAdapter } from "@hacado/ai-builder-email/server";
      `,
      resolveDir: path.resolve(__dirname, ".."),
    },
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node22",
    alias: { "lucide-react/dynamic": "lucide-react/dynamic.mjs" },
    write: false,
    outfile: "avo-builder-smoke.cjs",
    loader: { ".css": "empty" },
  });

  const filename = path.resolve(__dirname, "avo-builder-smoke.cjs");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  compiled.require = (id) => {
    assert.ok(id !== "next" && !id.startsWith("next/"), id);
    return require(id);
  };

  compiled._compile(result.outputFiles[0].text, filename);

  const page = compiled.exports.createPageBuilderAIAdapter({
    builder: "page",
    apps: [
      { appId: "blog-install", appName: "blog" },
      { appId: "gift-install", appName: "gift-card-studio" },
      { appId: "waitlist-install", appName: "waitlist" },
    ],
  });

  const schemas = page.getSchemas();
  for (const name of [
    "Heading",
    "PageLayout",
    "BlogPostTitle",
    "GiftCardPurchase",
    "BookingModern",
  ])
    assert.ok(schemas[name], name);

  const blocks = await page.getBlockSchemas({
    blockTypes: ["Heading", "GiftCardPurchase"],
  });

  assert.equal(blocks.length, 2);
  assert.ok(blocks.every((block) => block.defaultValue));
  const styles = await page.getStyleSchema({
    properties: ["fontSize", "backgroundColor"],
  });

  assert.equal(styles.length, 2);
  assert.equal(
    (
      await page.getStyleSchema({
        properties: [
          "gridColumnStart",
          "gridColumnEnd",
          "gridRowStart",
          "gridRowEnd",
        ],
      })
    ).length,
    4,
  );

  const headingStyles = blocks.find(
    (block) => block.type === "Heading",
  ).supportedStyles;

  assert.ok(headingStyles.some((style) => style.name === "gridColumnStart"));
  assert.ok(!headingStyles.some((style) => style.name === "objectFit"));
  assert.equal(
    blocks.find((block) => block.type === "GiftCardPurchase").defaultMetadata
      .giftCardStudioAppId,
    "gift-install",
  );

  assert.ok((await page.getDesignTokens()).length > 0);

  const email = compiled.exports.createEmailBuilderAIAdapter();
  const emailBlocks = await email.getBlockSchemas({
    blockTypes: ["Heading", "Button", "EmailLayout"],
  });

  assert.equal(emailBlocks.length, 3);
  assert.ok(emailBlocks.every((block) => block.defaultValue));
  assert.ok(
    (await email.getBlockAICapabilities({ blockType: "Heading" })).length > 0,
  );
});

test("app material preparation uses the queued regeneration record and passes verified insight context", async () => {
  const stubs = {
    "@hacado/services/avo-insights":
      'export const insightCollections = {preparations:"preparations",campaigns:"campaigns"}; export const insightId = () => "canonical-original"; export const resolveInsightDiscount = (...args) => globalThis.__avoTestDiscount(...args); export const resolveMaterialBinding = (...args) => globalThis.__avoTestBinding(...args); export const matchingBinding = (a,b) => a.revision === b.revision; export {InsightPreparationRejectedError, isInsightPreparationInfrastructureError} from "./packages/services/src/avo-insights/errors.ts";',
    "@hacado/services/database":
      "export const getDbConnection = async () => globalThis.__avoPreparationTestDb;",
    "@hacado/ai-core":
      'export const getAIProvider = () => {throw new Error("App material must not call AI")}; export const resolveModelForTask = getAIProvider; export const trackUsage = getAIProvider;',
    "./specialist-agents":
      "export const createAvoAgentToolDeps = () => ({runAgent: (...args) => globalThis.__avoPreparationTestAgent(...args)});",
  };

  const result = await build({
    stdin: {
      contents:
        'export {runInsightPreparation} from "@hacado/avo-runtime/insight-preparation";',
      resolveDir: path.resolve(__dirname, ".."),
    },
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node22",
    write: false,
    plugins: [
      {
        name: "preparation-boundaries",
        setup(builder) {
          builder.onResolve({ filter: /.*/ }, (args) =>
            stubs[args.path]
              ? { path: args.path, namespace: "boundary" }
              : undefined,
          );

          builder.onLoad({ filter: /.*/, namespace: "boundary" }, (args) => ({
            contents: stubs[args.path],
            loader: "js",
            resolveDir: path.resolve(__dirname, ".."),
          }));
        },
      },
    ],
  });

  const filename = path.resolve(__dirname, "avo-preparation-test.cjs");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  compiled._compile(result.outputFiles[0].text, filename);
  const asset = "app:custom:link";
  const original = {
    _id: "canonical-original",
    organizationId: "org",
    insightId: "insight",
    revision: "rev",
    asset,
    status: "ready",
    result: { data: { text: "Keep original" } },
  };

  const regenerated = {
    ...original,
    _id: "queued-new-version",
    status: "queued",
    attemptId: "attempt-2",
    updatedAt: new Date(),
  };

  delete regenerated.result;
  const rows = [original, regenerated];
  const matches = (row, query) =>
    Object.entries(query).every(([key, value]) =>
      value && typeof value === "object" && "$in" in value
        ? value.$in.includes(row[key])
        : row[key] === value,
    );

  const collection = {
    find: (query) => ({
      toArray: async () => rows.filter((row) => matches(row, query)),
    }),
    findOne: async (query) => rows.find((row) => matches(row, query)),
    updateOne: async (query, update) => {
      const row = rows.find((row) => matches(row, query));
      if (!row) return { modifiedCount: 0 };

      Object.assign(row, update.$set);
      return { modifiedCount: 1 };
    },
  };

  globalThis.__avoPreparationTestDb = { collection: () => collection };
  const insight = {
    _id: "insight",
    revision: "rev",
    detectorId: "unpaid",
    facts: { balance: { value: 20 } },
  };

  let runs = 0;
  const provider = {
    getInsightMaterialAssets: () => [{ asset }],
    prepareInsightMaterial: async (_app, input) => {
      runs++;
      assert.equal(input.insight, insight);
      return {
        status: "completed",
        presentation: { kind: "app", appName: "custom" },
        data: { amount: 20 },
      };
    },
  };

  const services = {
    organizationService: {
      getOrganization: async () => ({ slug: "example", domain: "example.com" }),
    },
    configurationService: {
      getConfiguration: async () => ({
        name: "Business",
        timeZone: "America/Toronto",
      }),
    },
    connectedAppsService: {
      getAppsByScope: async () => [{ _id: "custom", status: "connected" }],
      getAppService: async () => ({ service: provider }),
    },
  };

  const background = {
    service: {
      organizationId: "org",
      get: async () => insight,
      allowedAssets: async () => [asset],
      preparations: async () => rows,
    },
    services,
    access: {
      user: { memberId: "owner", id: "owner", language: "en" },
      accessibleAppIds: new Set(["custom"]),
    },
    apps: [{ _id: "custom" }],
  };

  const input = {
    insightId: "insight",
    revision: "rev",
    assets: [asset],
    brief: "Updated brief",
  };

  try {
    const output = await compiled.exports.runInsightPreparation(
      input,
      undefined,
      background,
      { "queued-new-version": "attempt-2" },
    );

    assert.equal(output[0]._id, "queued-new-version");
    assert.equal(regenerated.status, "ready");
    assert.equal(regenerated.result.data.amount, 20);
    assert.equal(original.result.data.text, "Keep original");
    assert.equal(runs, 1);
    assert.deepEqual(
      await compiled.exports.runInsightPreparation(
        input,
        undefined,
        background,
        { "queued-new-version": "old-attempt" },
      ),
      [],
    );

    assert.equal(runs, 1);
    const email = {
      ...regenerated,
      _id: "queued-email",
      asset: "email",
      status: "queued",
      attemptId: "email-attempt",
      result: undefined,
    };
    rows.push(email);
    insight.target = {
      type: "appointment",
      appointmentId: "appointment",
      customerId: "customer",
    };
    insight.materials = { email: { preferredAction: "send-to-target" } };
    background.service.allowedAssets = async () => ["email", asset];
    provider.getInsightMaterialAssets = () => [
      {
        asset,
        bindingArgumentRoots: ["paymentLink"],
        bindingGuardRoot: "paymentLink",
        bindingLinkRoot: "paymentLink",
      },
    ];
    provider.resolveInsightMaterialBinding = async () => ({
      arguments: { paymentLink: "https://example.com/link" },
    });
    const attempts = [];
    globalThis.__avoPreparationTestAgent = async (request) => {
      attempts.push(request);
      return attempts.length === 1
        ? {
            status: "error",
            message: "I couldn't produce valid document changes.",
          }
        : {
            status: "completed",
            data: {
              content: {
                id: "root",
                type: "EmailLayout",
                data: {
                  children: [
                    {
                      id: "greeting",
                      type: "Text",
                      data: {
                        props: {
                          value: [
                            {
                              type: "paragraph",
                              content: [{ text: "Hello {{customer.name}}" }],
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          };
    };
    await compiled.exports.runInsightPreparation(
      { ...input, assets: ["email", asset] },
      undefined,
      background,
      { "queued-email": "email-attempt" },
    );
    assert.equal(email.status, "ready");
    assert.equal(attempts.length, 2);
    assert.equal(attempts[0].input.directCustomerMessage, true);
    assert.equal(attempts[0].input.bindingLinkRoot, "paymentLink");
    assert.match(attempts[0].brief, /\{\{paymentLink\}\}/);
    assert.match(attempts[1].brief, /document and settings proposal tools/);
    const discountBinding = {
      provider: "core:discount",
      asset: "discount",
      resourceId: "offer",
      revision: "reviewed",
    };
    globalThis.__avoTestBinding = async () => ({
      binding: discountBinding,
      arguments: { discountOffer: { code: "RETURN10", valueFormatted: "10%" } },
    });
    globalThis.__avoTestDiscount = async () => ({
      id: "offer",
      version: "version",
      arguments: { code: "RETURN10", valueFormatted: "10%" },
    });
    const offerEmail = {
      ...email,
      _id: "offer-email",
      status: "queued",
      attemptId: "offer-attempt",
      result: undefined,
      materialBindings: [discountBinding],
    };
    rows.push(offerEmail);
    globalThis.__avoPreparationTestAgent = async (request) => {
      assert.equal(
        request.input.templateResourceExamples.discountOffer.code,
        "EXAMPLE10",
      );
      assert.match(request.brief, /\{\{discountOffer\.code\}\}/);
      return {
        status: "completed",
        data: {
          content: {
            id: "root",
            type: "EmailLayout",
            data: {
              children: [
                {
                  id: "offer",
                  type: "Text",
                  data: {
                    props: {
                      value: [
                        {
                          type: "paragraph",
                          content: [
                            {
                              text: "Hello {{customer.name}}: {{discountOffer.valueFormatted}} with {{discountOffer.code}}",
                            },
                          ],
                        },
                      ],
                    },
                  },
                },
              ],
            },
          },
        },
      };
    };
    await compiled.exports.runInsightPreparation(
      { ...input, assets: ["email"], materialBindings: [discountBinding] },
      undefined,
      background,
      { "offer-email": "offer-attempt" },
    );
    assert.equal(offerEmail.status, "ready");
    assert.deepEqual(offerEmail.materialBindings, [discountBinding]);
    globalThis.__avoTestBinding = async () => ({
      binding: { ...discountBinding, revision: "changed" },
    });
    await assert.rejects(
      compiled.exports.runInsightPreparation(
        { ...input, assets: ["email"], materialBindings: [discountBinding] },
        undefined,
        background,
        { "offer-email": "offer-attempt" },
      ),
      /selected resource changed/i,
    );

    const loyaltyBinding = {
      provider: "app:custom",
      asset,
      resourceId: "loyalty-id",
      revision: "loyalty-revision",
    };
    globalThis.__avoTestBinding = async () => ({
      binding: loyaltyBinding,
      arguments: { loyalty: { points: 50 } },
    });
    background.service.materialDefinitions = async () => [
      {
        asset,
        permissions: [],
        label: "Loyalty",
        bindingArgumentRoots: ["loyalty"],
        bindingExamples: { loyalty: { points: 100 } },
        bindingInstructions: "Include {{loyalty.points}}.",
        bindingRequiredVariables: ["loyalty.points"],
      },
    ];
    const loyaltyEmail = {
      ...email,
      _id: "loyalty-email",
      status: "queued",
      attemptId: "loyalty-attempt",
      result: undefined,
      materialBindings: [loyaltyBinding],
    };
    rows.push(loyaltyEmail);
    globalThis.__avoPreparationTestAgent = async (request) => {
      assert.equal(request.input.templateResourceExamples.loyalty.points, 100);
      return {
        status: "completed",
        data: {
          content: {
            id: "root",
            type: "EmailLayout",
            data: {
              children: [
                {
                  id: "loyalty",
                  type: "Text",
                  data: {
                    props: {
                      value: [
                        {
                          type: "paragraph",
                          content: [
                            {
                              text: "Hello {{customer.name}}, your balance is {{loyalty.points}} points.",
                            },
                          ],
                        },
                      ],
                    },
                  },
                },
              ],
            },
          },
        },
      };
    };
    await compiled.exports.runInsightPreparation(
      { ...input, assets: ["email"], materialBindings: [loyaltyBinding] },
      undefined,
      background,
      { "loyalty-email": "loyalty-attempt" },
    );
    assert.equal(loyaltyEmail.status, "ready");
    background.service.allowedAssets = async () => [asset];
    regenerated.status = "queued";
    provider.prepareInsightMaterial = async () => {
      throw Object.assign(new Error("Connection lost"), {
        name: "MongoNetworkError",
      });
    };
    await assert.rejects(
      compiled.exports.runInsightPreparation(input, undefined, background, {
        "queued-new-version": "attempt-2",
      }),
      { name: "MongoNetworkError" },
    );
    assert.equal(regenerated.status, "preparing");
    assert.equal(regenerated.error, undefined);
    assert.equal(original.status, "ready");
  } finally {
    delete globalThis.__avoPreparationTestDb;
    delete globalThis.__avoPreparationTestAgent;
    delete globalThis.__avoTestBinding;
    delete globalThis.__avoTestDiscount;
  }
});
