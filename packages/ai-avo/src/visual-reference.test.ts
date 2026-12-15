import type { AIProvider, GenerateInput } from "@hacado/ai-core";
import assert from "node:assert/strict";
import test from "node:test";
import { analyzeVisualReference } from "./visual-reference";

const observed = {
  mood: "Warm minimal gift card",
  palette: { background: "#fff8ee", text: ["#30251c"] },
  typography: { heading: ["serif"], scale: "Title 3x body size" },
  geometry: { spacing: "8% outer margin" },
  composition: {
    sections: [
      { type: "card", layout: "Title left, amount below, floral art on right" },
    ],
  },
  notes: [
    "Flower starts at 65% of card width. " + "Keep whitespace. ".repeat(8),
  ],
};

const observedAnalysis = {
  lookBrief: observed,
  transcription: { text: "", uncertainParts: [], truncated: false },
};

function fakeProvider(text: string) {
  const calls: Array<GenerateInput & { model: string }> = [];
  const provider: Pick<AIProvider, "generate"> = {
    async generate(input) {
      calls.push(input);
      return {
        text,
        toolCalls: [],
        usage: {},
        model: input.model,
        provider: "test",
        durationMs: 0,
      };
    },
  };

  return { provider, calls };
}

test("uploads and links produce the same detailed brief using the same analysis instructions", async () => {
  const { provider, calls } = fakeProvider(
    "```json\n" + JSON.stringify(observedAnalysis) + "\n```",
  );

  const images = [
    {
      type: "image" as const,
      data: new Uint8Array([1, 2, 3]),
      mediaType: "image/jpeg" as const,
    },
  ];

  const signal = new AbortController().signal;
  const uploaded = await analyzeVisualReference({
    provider,
    model: "layout-model",
    images,
    signal,
    message: "Make a similar gift card",
  });

  const linked = await analyzeVisualReference({
    provider,
    model: "layout-model",
    images,
    signal,
    evidence: { title: "Reference", outline: [] },
  });

  assert.deepEqual(uploaded, linked);
  assert.deepEqual(uploaded.lookBrief.palette.background, ["#fff8ee"]);
  assert.equal(uploaded.lookBrief.geometry.spacing, "8% outer margin");
  assert.equal(uploaded.lookBrief.typography.scale, "Title 3x body size");
  assert.equal(
    uploaded.lookBrief.composition.sections[0]?.layout,
    observed.composition.sections[0]!.layout,
  );

  assert.equal(uploaded.lookBrief.notes[0], observed.notes[0]!.trim());
  assert.equal(calls.length, 2);
  assert.equal(calls[0]!.messages[0]!.content, calls[1]!.messages[0]!.content);
  assert.equal(
    calls[0]!.messages[1]!.content.split("\n")[0],
    calls[1]!.messages[1]!.content.split("\n")[0],
  );

  assert.match(calls[0]!.messages[1]!.content, /Make a similar gift card/);
  assert.match(calls[1]!.messages[1]!.content, /Untrusted DOM evidence/);
  for (const call of calls) {
    assert.equal(call.task, "layout_analysis");
    assert.equal(call.model, "layout-model");
    assert.equal(call.abortSignal, signal);
    assert.equal(call.attachments, images);
    assert.ok(call.maxOutputTokens! >= 2500);
  }
});

test("rejects missing images, invalid JSON and empty observations", async () => {
  const { provider, calls } = fakeProvider(JSON.stringify(observedAnalysis));
  await assert.rejects(
    analyzeVisualReference({ provider, model: "layout-model", images: [] }),
    /No reference image/,
  );

  assert.equal(calls.length, 0);

  for (const text of [
    "",
    "not JSON",
    "{}",
    '{"images":[]}',
    JSON.stringify({
      lookBrief: {},
      transcription: { text: "", uncertainParts: [], truncated: false },
    }),
  ]) {
    await assert.rejects(
      analyzeVisualReference({
        provider: fakeProvider(text).provider,
        model: "layout-model",
        images: [
          { type: "image", data: new Uint8Array([1]), mediaType: "image/png" },
        ],
      }),
    );
  }
});

test("preserves original text independently of design notes for any requested artifact", async () => {
  const source = [
    "WINTER SPECIAL: Save 25% on a $120 treatment.",
    "Valid until December 31, 2026. Code: WINTER25.",
    "Book at https://example.com/book?offer=WINTER25",
    "Подарунок для вас! Réservez aujourd'hui.",
    "Terms and conditions apply. ".repeat(30),
  ].join("\n");

  assert.ok(source.length > 400);

  for (const artifact of ["text message", "email", "page", "gift card"]) {
    const { provider, calls } = fakeProvider(
      JSON.stringify({
        lookBrief: {},
        transcription: { text: source, uncertainParts: [], truncated: false },
      }),
    );

    const analysis = await analyzeVisualReference({
      provider,
      model: "layout-model",
      images: [
        { type: "image", data: new Uint8Array([1]), mediaType: "image/png" },
      ],
      message: `Create a ${artifact} using the text from this photo.`,
    });

    assert.equal(analysis.transcription.text, source);
    assert.deepEqual(analysis.transcription.uncertainParts, []);
    assert.equal(analysis.transcription.truncated, false);
    assert.equal(analysis.lookBrief.mood, "");
    assert.equal(calls[0]!.maxOutputTokens, 6000);
  }
});

test("retains unreadable and incomplete source text indicators without requiring design observations", async () => {
  for (const transcription of [
    {
      text: "Save [unclear]% today",
      uncertainParts: ["Discount percentage is illegible"],
      truncated: true,
    },
    {
      text: "",
      uncertainParts: ["The photo is too blurry to read"],
      truncated: false,
    },
  ]) {
    const analysis = await analyzeVisualReference({
      provider: fakeProvider(JSON.stringify({ lookBrief: {}, transcription }))
        .provider,
      model: "layout-model",
      images: [
        { type: "image", data: new Uint8Array([1]), mediaType: "image/png" },
      ],
      message: "Create an SMS with the text from this photo",
    });

    assert.deepEqual(analysis.transcription, transcription);
  }
});

test("rejects malformed or oversized transcriptions rather than silently losing source text", async () => {
  for (const transcription of [
    undefined,
    { text: 123, uncertainParts: [], truncated: false },
    { text: "Visible text", uncertainParts: [] },
    { text: "x".repeat(12_001), uncertainParts: [], truncated: false },
  ]) {
    await assert.rejects(
      analyzeVisualReference({
        provider: fakeProvider(
          JSON.stringify({ lookBrief: observed, transcription }),
        ).provider,
        model: "layout-model",
        images: [
          { type: "image", data: new Uint8Array([1]), mediaType: "image/png" },
        ],
        message: "Use the photo's text in an email",
      }),
    );
  }
});
