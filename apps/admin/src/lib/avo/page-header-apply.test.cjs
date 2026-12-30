const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const { transformSync } = require("esbuild");

function loadApply() {
  const filename = path.join(__dirname, "apply-proposal.ts");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  const stubs = {
    "@hacado/logger": { getLoggerFactory: () => () => ({}) },
    "@hacado/types/pages": require("@hacado/types/pages"),
    "@hacado/ai-avo/page-header-change": require("@hacado/ai-avo/page-header-change"),
    zod: require("zod"),
  };

  compiled.require = (id) => stubs[id] ?? {};
  compiled._compile(
    transformSync(fs.readFileSync(filename, "utf8"), {
      loader: "ts",
      format: "cjs",
      target: "node22",
    }).code,
    filename,
  );

  return compiled.exports.applyGenericProposal;
}

test("saved header changes preserve unrelated settings and reset only requested overrides", async () => {
  const apply = loadApply();
  const existing = {
    name: "Main header",
    menu: [
      { type: "link", url: "/book", label: "Book", showOnMobileHeader: true },
    ],
    position: "fixed",
    allowContentAbove: true,
    useCustomWidth: true,
    width: {
      base: { value: 900, unit: "px" },
      xl: { value: 1200, unit: "px" },
    },
    scrolled: { topOffset: 12, borderRadius: "xl" },
    mobile: {
      scrolled: { width: { base: { value: 90, unit: "%" } }, topOffset: 8 },
    },
    useCustomMenuButton: true,
    menuButton: {
      variant: "outline",
      mobile: { size: "icon", scrolled: { variant: "ghost" } },
    },
    collapseMenuOnOverflow: true,
    collapsedMenuBehavior: "more",
  };

  let saved;
  const services = {
    pagesService: {
      getPageHeader: async () => existing,
      checkUniquePageHeaderName: async () => true,
      updatePageHeader: async (_id, data) => {
        saved = data;
      },
    },
  };

  const invoke = (payload) =>
    apply(services, {}, {}, {}, "", new Request("http://localhost"), {
      kind: "generic",
      payload: {
        action: "pageHeaderChange",
        pageHeaderAction: "update",
        headerId: "header",
        ...payload,
      },
    });

  const result = await invoke({
    merge: true,
    data: {
      width: { base: { value: 800, unit: "px" } },
      menuButton: { mobile: { variant: "primary" } },
    },
    resetFields: ["scrolled.borderRadius", "mobile.scrolled.width.base"],
  });

  assert.equal(result.status, "applied");
  assert.deepEqual(saved.width, {
    base: { value: 800, unit: "px" },
    xl: { value: 1200, unit: "px" },
  });

  assert.equal(saved.allowContentAbove, true);
  assert.equal(saved.scrolled.topOffset, 12);
  assert.equal(saved.scrolled.borderRadius, undefined);
  assert.equal(saved.mobile.scrolled.width.base, undefined);
  assert.equal(saved.mobile.scrolled.topOffset, 8);
  assert.deepEqual(saved.menuButton.mobile, {
    size: "icon",
    variant: "primary",
    scrolled: { variant: "ghost" },
  });

  assert.equal(saved.menu[0].showOnMobileHeader, true);
  assert.equal(existing.scrolled.borderRadius, "xl");

  saved = undefined;
  assert.equal(
    (
      await invoke({
        merge: true,
        data: {},
        resetFields: ["__proto__.polluted"],
      })
    ).status,
    "error",
  );

  assert.equal(
    (await invoke({ data: {}, resetFields: ["scrolled.topOffset"] })).status,
    "error",
  );

  assert.equal(saved, undefined);
});
