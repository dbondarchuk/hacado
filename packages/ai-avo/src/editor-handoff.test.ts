import assert from "node:assert/strict";
import test from "node:test";
import {
  editorHandoffIfNoDraft,
  proposalFillsOpenEditor,
  readRelatedProposals,
} from "./editor-handoff";
import type { AvoProposal } from "./types";

const editors = new Set(["forms", "appointment-reminders", "page-builder"]);

function generic(app?: string): AvoProposal {
  return {
    id: "p1",
    kind: "generic",
    title: "Reminder",
    payload: app
      ? { app, action: "create-appointment-reminder" }
      : { action: "settingsChange" },
  };
}

test("a reminder proposed from the form editor is saved", () => {
  const fills = proposalFillsOpenEditor(
    { mode: "edit", surface: "forms" },
    generic("appointment-reminders"),
    editors,
  );

  assert.equal(fills, false);
});

test("a form proposal on the form editor fills the form", () => {
  const fills = proposalFillsOpenEditor(
    { mode: "edit", surface: "forms" },
    generic("forms"),
    editors,
  );

  assert.equal(fills, true);
});

test("a builder proposal with no app still fills the builder", () => {
  const fills = proposalFillsOpenEditor(
    { mode: "edit", surface: "page-builder" },
    generic(),
    editors,
  );

  assert.equal(fills, true);
});

test("a catalog proposal fills only the catalog surface", () => {
  const proposal: AvoProposal = {
    id: "c1",
    kind: "catalog",
    title: "Service",
    payload: { entityType: "service" },
  };

  assert.equal(
    proposalFillsOpenEditor(
      { mode: "edit", surface: "catalog" },
      proposal,
      editors,
    ),
    true,
  );

  assert.equal(
    proposalFillsOpenEditor(
      { mode: "edit", surface: "forms" },
      proposal,
      editors,
    ),
    false,
  );
});

test("prose plus a tool proposal is a handoff", () => {
  const handoff = editorHandoffIfNoDraft({
    text: "I prepared a reminder for the day before.",
    proposals: [generic("appointment-reminders")],
  });

  assert.equal(handoff?.summary, "I prepared a reminder for the day before.");
  assert.equal(handoff?.relatedProposals.length, 1);
});

test("draft JSON is not treated as a handoff", () => {
  const handoff = editorHandoffIfNoDraft({
    text: '{"name":"Intake"}',
    proposals: [generic("appointment-reminders")],
  });

  assert.equal(handoff, null);
});

test("readRelatedProposals keeps valid proposals", () => {
  const proposals = readRelatedProposals({
    relatedProposals: [generic("forms"), { kind: "generic" }],
  });

  assert.equal(proposals?.length, 1);
  assert.equal(proposals?.[0]?.payload.app, "forms");
});
