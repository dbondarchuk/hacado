import type { I18nFn } from "@hacado/i18n";
import assert from "node:assert/strict";
import test from "node:test";
import { businessCopyTranslator } from "./business-copy";

const translate = ((key: string) => `translated:${key}`) as I18nFn<
  undefined,
  undefined
>;

const key = (suffix: string) =>
  `builder.pageBuilder.pageTemplates.salon.${suffix}` as Parameters<
    typeof translate
  >[0];

test("business pages use the real name and omit demo claims", () => {
  const t = businessCopyTranslator(translate, "salon", " Real Studio ");
  assert.equal(t(key("home.heroTitle")), "Real Studio");
  assert.equal(t(key("about.body1")), "");
  assert.equal(t(key("service.bullet1")), "");
  assert.equal(t(key("terms.appointmentsBody")), "");
  assert.equal(
    t(key("home.galleryTitle")),
    "translated:builder.pageBuilder.pageTemplates.shared.sampleGallery",
  );

  assert.equal(
    t(key("home.servicesTitle")),
    "translated:install.wizard.finish.pageDefaults.home.ourServicesLabel",
  );

  assert.equal(t(key("unrelated")), `translated:${key("unrelated")}`);
});

test("public demos retain their original translations", () => {
  const t = businessCopyTranslator(translate, "salon");
  assert.equal(t(key("home.heroTitle")), `translated:${key("home.heroTitle")}`);
});

test("uses only a real business description in the story", () => {
  const real = businessCopyTranslator(
    translate,
    "salon",
    "Real Studio",
    "Haircuts for all ages.",
  );

  assert.equal(real(key("about.body1")), "Haircuts for all ages.");
  const placeholder = businessCopyTranslator(
    translate,
    "salon",
    "Real Studio",
    "Real Studio - Book online with Hacado.",
  );

  assert.equal(placeholder(key("about.body1")), "");
});
