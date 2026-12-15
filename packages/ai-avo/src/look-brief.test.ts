import assert from "node:assert/strict";
import test from "node:test";
import { parseLookBrief } from "./look-brief";

test("normalizes prose fields returned by layout analysis", () => {
  const brief = parseLookBrief({
    mood: "Clean and warm",
    palette: {
      primary: ["#5b4038"],
      background: "#ffffff",
      text: "#232323",
      accent: "#d8b59d",
    },
    typography: "Rounded sans serif headings and readable body text",
    geometry: "Soft corners with generous spacing",
    composition: {
      sections: [{ type: "hero", layout: "A".repeat(260), columns: 2 }],
    },
    imagery: "Warm salon photography",
  });

  assert.deepEqual(brief.palette.background, ["#ffffff"]);
  assert.deepEqual(brief.palette.text, ["#232323"]);
  assert.equal(brief.typography.heading.length, 1);
  assert.match(brief.imagery.style ?? "", /salon/);
  assert.equal(brief.composition.sections[0]?.layout.length, 200);
});
