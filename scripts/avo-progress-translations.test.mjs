import { createTranslator } from "next-intl";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import {
  deepMergeMessages,
  getLocaleChain,
  languages,
} from "../packages/i18n/src/locale-catalog.ts";
import { resolveI18nLabel } from "../packages/i18n/src/resolve-label.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const appsRoot = path.join(root, "packages/app-store/src/apps");
const messageCache = new Map();

function loadNamespace(directory, locale, namespace) {
  let messages = {};

  for (const parent of [...getLocaleChain(locale)].reverse()) {
    const file = path.join(directory, parent, `${namespace}.yaml`);
    if (fs.existsSync(file)) {
      messages = deepMergeMessages(
        messages,
        parse(fs.readFileSync(file, "utf8")) ?? {},
      );
    }
  }

  return messages;
}

function messagesFor(locale) {
  if (messageCache.has(locale)) return messageCache.get(locale);

  const messages = {};
  for (const namespace of ["admin", "builder"]) {
    messages[namespace] = loadNamespace(
      path.join(root, "packages/i18n/src/locales"),
      locale,
      namespace,
    );
  }

  for (const app of fs.readdirSync(appsRoot)) {
    const directory = path.join(appsRoot, app, "translations");
    if (fs.existsSync(directory)) {
      messages[`app_${app}_admin`] = loadNamespace(directory, locale, "admin");
    }
  }

  messageCache.set(locale, messages);
  return messages;
}

function staticToolLabelKeys(directory) {
  const keys = new Set();
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      for (const key of staticToolLabelKeys(file)) keys.add(key);
    } else if (/\.tsx?$/.test(file) && !file.endsWith(".d.ts")) {
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(/labelKey:\s*["']([^"']+)["']/g)) {
        if (match[1].includes(".tools.")) keys.add(match[1]);
      }
    }
  }

  return keys;
}

test("resolves reported Avo, builder and app progress labels in every supported locale", () => {
  for (const locale of languages) {
    const messages = messagesFor(locale);
    const errors = [];
    const translate = createTranslator({
      locale,
      messages,
      onError: (error) => errors.push(error),
    });

    for (const [labelKey, expected] of [
      [
        "app_appointment-reminders_admin.ai.tools.proposingCreate",
        messages["app_appointment-reminders_admin"].ai.tools.proposingCreate,
      ],
      [
        "builder.ai.tools.loadingTemplate",
        messages.builder.ai.tools.loadingTemplate,
      ],
      [
        "avo.tools.loadingProposalSchemas",
        messages.admin.avo.tools.loadingProposalSchemas,
      ],
      ["avo.tools.runningAgent", messages.admin.avo.tools.runningAgent],
      ["admin.avo.tools.runningAgent", messages.admin.avo.tools.runningAgent],
    ]) {
      assert.equal(
        resolveI18nLabel(
          translate,
          { label: "English fallback", labelKey },
          "admin",
        ),
        expected,
        `${locale}: ${labelKey}`,
      );
    }

    assert.deepEqual(errors, []);
  }
});

test("tool progress labels have translations across all supported locales", () => {
  const keys = new Set();
  for (const directory of [
    "packages/ai-avo/src",
    "packages/ai-tools/src",
    "packages/ai-builder-core/src",
    "packages/app-store/src/apps",
  ]) {
    for (const key of staticToolLabelKeys(path.join(root, directory)))
      keys.add(key);
  }

  assert.ok(keys.size > 50);

  const missing = [];
  for (const locale of languages) {
    const translate = createTranslator({
      locale,
      messages: messagesFor(locale),
    });
    for (const key of keys) {
      if (!translate.has(key) && !translate.has(`admin.${key}`))
        missing.push(`${locale}: ${key}`);
    }
  }

  assert.deepEqual(missing, []);
});

test("unknown or absent progress keys use readable fallback text without translation errors", () => {
  const errors = [];
  const translate = createTranslator({
    locale: "fr",
    messages: messagesFor("fr"),
    onError: (error) => errors.push(error),
  });

  for (const labelKey of [
    undefined,
    "avo.tools.futureStep",
    "builder.ai.tools.futureStep",
    "app_unknown_admin.ai.tools.futureStep",
  ]) {
    assert.equal(
      resolveI18nLabel(
        translate,
        { label: "Preparing a change", labelKey },
        "admin",
      ),
      "Preparing a change",
    );
  }

  assert.deepEqual(errors, []);
});
