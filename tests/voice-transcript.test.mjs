import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { composeVoiceTranscript } from "../src/lib/voice-transcript.ts";

describe("voice transcript composition", () => {
  it("replaces interim results instead of repeating earlier speech", () => {
    const firstUpdate = [
      { 0: { transcript: "What is" }, isFinal: false },
    ];
    const secondUpdate = [
      { 0: { transcript: "What is" }, isFinal: true },
      { 0: { transcript: "photosynthesis" }, isFinal: false },
    ];
    const finalUpdate = [
      { 0: { transcript: "What is" }, isFinal: true },
      { 0: { transcript: "photosynthesis?" }, isFinal: true },
    ];

    assert.equal(composeVoiceTranscript("Explain this:", firstUpdate), "Explain this: What is");
    assert.equal(composeVoiceTranscript("Explain this:", secondUpdate), "Explain this: What is photosynthesis");
    assert.equal(composeVoiceTranscript("Explain this:", finalUpdate), "Explain this: What is photosynthesis?");
  });

  it("handles empty recognition results and whitespace cleanly", () => {
    assert.equal(composeVoiceTranscript("  ", []), "");
    assert.equal(composeVoiceTranscript("Existing prompt", [{ 0: { transcript: "  another  " }, isFinal: true }]), "Existing prompt another");
  });
});
