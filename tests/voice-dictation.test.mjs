import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanupTranscript, insertDictatedText } from "../src/lib/student-os-voice-dictation.ts";

describe("StudentOSVoiceDictation helpers", () => {
  it("cleans up smart dictation by removing fillers and adding punctuation", () => {
    const out = cleanupTranscript("um explain uh photosynthesis in simple words", "smart");
    assert.equal(out, "Explain photosynthesis in simple words.");
  });

  it("preserves exact wording in exact mode while capitalizing and punctuating", () => {
    const out = cleanupTranscript("um explain newton's second law", "exact");
    assert.equal(out, "Um explain newton's second law.");
  });

  it("preserves Bengali script and dari punctuation without forcing English period", () => {
    const out = cleanupTranscript("আমি পদার্থবিজ্ঞান পড়তে চাই।", "smart");
    assert.equal(out, "আমি পদার্থবিজ্ঞান পড়তে চাই।");
  });

  it("keeps Banglish intact and adds period when missing", () => {
    const out = cleanupTranscript("amar physics chapter 4 bujhte problem hocche", "smart");
    assert.equal(out, "Amar physics chapter 4 bujhte problem hocche.");
  });

  it("returns empty string for blank input", () => {
    assert.equal(cleanupTranscript("   ", "smart"), "");
  });

  it("appends dictated text cleanly when no cursor range is provided", () => {
    assert.equal(insertDictatedText("Explain", "gravity."), "Explain gravity.");
    assert.equal(insertDictatedText("", "Hello."), "Hello.");
  });

  it("inserts text at cursor position without overwriting existing words", () => {
    const out = insertDictatedText("Explain laws", "Newton's", 8, 8);
    assert.equal(out, "Explain Newton's laws");
  });

  it("replaces only the highlighted selection when range is provided", () => {
    const out = insertDictatedText("Explain chemistry now", "physics", 8, 17);
    assert.equal(out, "Explain physics now");
  });
});
