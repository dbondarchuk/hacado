import assert from "node:assert/strict";
import { test } from "node:test";
import { socialCaptionFacts, socialCaptionPrompt } from "./social-caption";

test("formats social caption durations in localized hours and minutes", () => {
  assert.deepEqual(socialCaptionFacts({ duration: 120, openings: 4 }, "en"), {
    duration: "2 hours",
    openings: 4,
  });

  assert.equal(
    socialCaptionFacts({ duration: 90 }, "en").duration,
    "1 hour and 30 minutes",
  );

  assert.equal(
    socialCaptionFacts({ duration: 30 }, "en").duration,
    "30 minutes",
  );

  assert.equal(
    socialCaptionFacts({ duration: 120 }, "fr").duration,
    "2 heures",
  );

  assert.equal(
    socialCaptionFacts({ duration: 120 }, "not_a_locale").duration,
    "2 hours",
  );
});

test("leaves missing or invalid durations unchanged", () => {
  for (const duration of [undefined, 0, -1, 1.5, "120"]) {
    const facts = { duration };
    assert.equal(socialCaptionFacts(facts, "en"), facts);
  }
});

test("formats verified appointment starts in the business time zone", () => {
  const facts = {
    duration: 120,
    availableTimes: JSON.stringify([
      "2026-12-19T14:00:00.000Z",
      "2026-12-19T16:00:00.000Z",
    ]),
  };

  const formatted = socialCaptionFacts(facts, "en-US", "America/Toronto");
  assert.equal(formatted.duration, "2 hours");
  assert.equal(formatted.availableTimes, "9:00 AM and 11:00 AM");
  assert.notEqual(
    socialCaptionFacts(facts, "en-US", "Asia/Tokyo").availableTimes,
    formatted.availableTimes,
  );

  assert.equal(typeof facts.availableTimes, "string");
});

test("tailors social instructions to holidays and appointment openings", () => {
  const holiday = socialCaptionPrompt("seasonal");
  assert.match(holiday, /holiday or occasion/);
  assert.match(holiday, /Do not invent an offer/);
  assert.doesNotMatch(holiday, /actual available start times/);

  for (const detector of ["tomorrow", "upcoming-capacity"]) {
    const availability = socialCaptionPrompt(detector);
    assert.match(availability, /actual available start times/);
    assert.doesNotMatch(availability, /specified holiday/);
  }
});
