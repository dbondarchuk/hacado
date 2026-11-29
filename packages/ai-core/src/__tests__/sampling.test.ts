import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  modelSupportsTemperature,
  temperatureForModel,
} from "../provider/sampling";

describe("temperatureForModel", () => {
  it("omits temperature for GPT-6.1 Terra and Luna", () => {
    assert.equal(modelSupportsTemperature("openai/gpt-6.1-terra"), false);
    assert.equal(modelSupportsTemperature("openai/gpt-6-luna"), false);
    assert.equal(temperatureForModel("openai/gpt-6.1-terra", 0.35), undefined);
    assert.equal(temperatureForModel("openai/gpt-6-luna", 0.2), undefined);
  });

  it("keeps temperature for unknown non-reasoning models", () => {
    assert.equal(modelSupportsTemperature("openai/gpt-4.1"), true);
    assert.equal(temperatureForModel("openai/gpt-4.1", 0.4), 0.4);
  });
});
