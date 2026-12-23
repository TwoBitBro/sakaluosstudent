import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  detectFlashcardFormat,
  flashcardDuplicateKey,
  parseFlashcardSource,
} from "../src/lib/flashcard-import.ts";

describe("flashcard import parsing", () => {
  it("detects formats from file extensions and pasted content", () => {
    assert.equal(detectFlashcardFormat("Front,Back", "study.CSV"), "csv");
    assert.equal(detectFlashcardFormat("Front\tBack", "cards.txt"), "tsv");
    assert.equal(detectFlashcardFormat('[{"front":"Q","back":"A"}]'), "json");
  });

  it("parses quoted CSV fields, escaped quotes, and embedded newlines", () => {
    const parsed = parseFlashcardSource(
      'Front,Back\r\n"What, exactly?","She said ""study""\nand review."\r\n',
      "csv",
    );

    assert.deepEqual(parsed.columns, ["Front", "Back"]);
    assert.deepEqual(parsed.rows, [["What, exactly?", 'She said "study"\nand review.']]);
    assert.deepEqual(parsed.rowNumbers, [2]);
    assert.equal(parsed.suggestedFrontColumn, 0);
    assert.equal(parsed.suggestedBackColumn, 1);
  });

  it("parses TSV and Anki text metadata without importing the metadata as a card", () => {
    const parsed = parseFlashcardSource(
      "#separator:tab\n#html:true\n#columns:Front\tBack\tTags\nMitosis\tCell division\tbiology",
      "tsv",
    );

    assert.deepEqual(parsed.columns, ["Front", "Back", "Tags"]);
    assert.deepEqual(parsed.rows, [["Mitosis", "Cell division", "biology"]]);
    assert.equal(parsed.suggestedFrontColumn, 0);
    assert.equal(parsed.suggestedBackColumn, 1);
  });

  it("parses JSON card objects, card arrays, and a cards wrapper", () => {
    const objects = parseFlashcardSource(
      '{"cards":[{"question":"Q1","answer":"A1"},{"question":"Q2","answer":"A2"}]}',
      "json",
    );
    const pairs = parseFlashcardSource('[["Q","A"]]', "json");

    assert.deepEqual(objects.columns, ["question", "answer"]);
    assert.deepEqual(objects.rows, [["Q1", "A1"], ["Q2", "A2"]]);
    assert.equal(objects.suggestedFrontColumn, 0);
    assert.equal(objects.suggestedBackColumn, 1);
    assert.deepEqual(pairs.rows, [["Q", "A"]]);
  });

  it("rejects malformed or oversized data rather than silently dropping rows", () => {
    assert.throws(() => parseFlashcardSource('"unclosed,field', "csv"), /Unclosed quoted field/);
    assert.throws(() => parseFlashcardSource("{bad json}", "json"), /JSON file is invalid/);
    assert.throws(() => parseFlashcardSource("", "csv"), /Choose a file or paste/);
  });

  it("reports blank rows for correction and enforces size and card-count limits", () => {
    const withBlankRow = parseFlashcardSource("Front,Back\n\nQuestion,Answer", "csv");
    const tooManyCards = ["Front,Back", ...Array.from({ length: 1001 }, (_, index) => `Q${index},A${index}`)].join("\n");

    assert.deepEqual(withBlankRow.rows, [["", ""], ["Question", "Answer"]]);
    assert.throws(() => parseFlashcardSource("x".repeat(1024 * 1024 + 1), "csv"), /under 1 MB/);
    assert.throws(() => parseFlashcardSource(tooManyCards, "csv"), /limited to 1,000 cards/);
  });

  it("matches duplicate cards without case or whitespace differences", () => {
    assert.equal(
      flashcardDuplicateKey("  What is   ATP? ", "Energy currency"),
      flashcardDuplicateKey("what is ATP?", " Energy   currency "),
    );
    assert.notEqual(flashcardDuplicateKey("Question", "Answer A"), flashcardDuplicateKey("Question", "Answer B"));
  });
});
