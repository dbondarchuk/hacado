import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findAvoModalDock } from "./modal-dock";

function layer(width: number, ...attributes: string[]): HTMLElement {
  return {
    hasAttribute: (name: string) => attributes.includes(name),
    getBoundingClientRect: () => ({ width }),
  } as HTMLElement;
}

describe("Avo modal docking", () => {
  it("docks inside an opted-in insight dialog even on a wide desktop", () => {
    const host = layer(768, "data-avo-dock");
    assert.deepEqual(findAvoModalDock([host], 1920), { host, mode: "side" });
  });

  it("overlays the opted-in dialog on mobile", () => {
    const host = layer(360, "data-avo-dock");
    assert.deepEqual(findAvoModalDock([host], 390), { host, mode: "overlay" });
  });

  it("preserves automatic docking for wide communication dialogs", () => {
    const host = layer(1400);
    assert.deepEqual(findAvoModalDock([host], 2560), { host, mode: "side" });
    assert.equal(findAvoModalDock([layer(512)], 1920), null);
  });

  it("keeps image preview dialogs excluded", () => {
    const preview = layer(1400, "data-avo-dock", "data-image-preview-dialog");
    const host = layer(768, "data-avo-dock");
    assert.deepEqual(findAvoModalDock([preview, host], 1920), {
      host,
      mode: "side",
    });
  });
});

it("docks in the communication dialog above an insight dialog", () => {
  const insight = layer(768, "data-avo-dock");
  const communication = layer(1400, "data-avo-dock");
  assert.deepEqual(findAvoModalDock([insight, communication], 1920), {
    host: communication,
    mode: "side",
  });
});
