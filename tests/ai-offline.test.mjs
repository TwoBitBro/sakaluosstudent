import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { aiNetworkErrorMessage, OFFLINE_AI_MESSAGE } from "../src/lib/ai-offline.ts";

describe("AI offline messaging", () => {
  it("explains that AI needs internet while preserving offline study data", () => {
    assert.equal(aiNetworkErrorMessage(new TypeError("fetch failed"), true), OFFLINE_AI_MESSAGE);
    assert.equal(aiNetworkErrorMessage(new Error("network unavailable"), false), OFFLINE_AI_MESSAGE);
  });

  it("keeps provider failures distinct when the device is online", () => {
    assert.equal(
      aiNetworkErrorMessage(new Error("provider rejected request"), true),
      "Unable to connect to the AI provider. Please try again.",
    );
  });
});
