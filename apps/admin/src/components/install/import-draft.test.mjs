import assert from "node:assert/strict";
import test from "node:test";
import { discardInstallImport, getImportBackup } from "./import-draft.ts";

test("restores the original draft after an import and a refresh", () => {
  const original = {
    businessName: "Original",
    businessAbout: "About us",
    slug: "original",
    address: { addressLocality: "Toronto" },
    installLogo: undefined,
    industry: "beauty",
    businessCategory: "beauty",
    country: "CA",
    currency: "CAD",
    installSchedule: [{ weekDay: 1, shifts: [] }],
    installServices: [{ clientId: "original", name: "Original service" }],
    importWorkspacePending: false,
    importServicesPending: false,
    importSchedulePending: false,
    websitePackId: "chosen-design",
  };

  const backup = getImportBackup(original);
  const imported = {
    ...original,
    businessName: "Imported",
    installLogo: "/assets/imported.jpg",
    installServices: [{ clientId: "new", name: "Imported service" }],
    importWorkspacePending: true,
    importBackup: backup,
    importSummary: { services: 1, photos: 2, photosFailed: 0 },
  };

  const reloaded = JSON.parse(JSON.stringify(imported));
  assert.deepEqual(getImportBackup(reloaded), backup);
  const restored = discardInstallImport(reloaded);
  assert.equal(restored.businessName, original.businessName);
  assert.equal(restored.installLogo, null);
  assert.deepEqual(restored.installServices, original.installServices);
  assert.equal(restored.importWorkspacePending, false);
  assert.equal(restored.websitePackId, "chosen-design");
  assert.equal(restored.importBackup, undefined);
  assert.equal(restored.importSummary, undefined);
});
