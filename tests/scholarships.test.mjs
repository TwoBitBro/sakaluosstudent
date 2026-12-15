import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFile } from "node:fs/promises";
import {
  findScholarships,
  getPreviousExamOptions,
  previousExamNeedsBoard,
} from "../src/lib/scholarships.ts";

const profile = {
  currentLevel: "Class 8",
  previousExam: "Class 7 Annual Examination",
  currentBoard: "WBBSE",
  previousBoard: "",
  passingYear: "2026",
  previousMarks: "82",
  stream: "",
  gender: "",
  category: "SC",
  minority: "",
  domicileState: "West Bengal",
  annualIncome: "Below ₹1 lakh",
  approximateIncome: "",
};

const ids = (matches) => matches.map((item) => item.id).sort();

describe("Scholarship Finder previous examination logic", () => {
  it("shows only the relevant previous examination for each level", () => {
    assert.deepEqual(getPreviousExamOptions("Class 8"), [
      "Class 7 Annual Examination",
    ]);
    assert.deepEqual(getPreviousExamOptions("Class 9"), [
      "Class 8 Annual Examination",
    ]);
    assert.deepEqual(getPreviousExamOptions("Class 10"), [
      "Class 9 Annual Examination",
    ]);
    assert.deepEqual(getPreviousExamOptions("Class 11"), [
      "Class 10 Madhyamik / Equivalent Board Examination",
    ]);
    assert.deepEqual(getPreviousExamOptions("Class 12"), [
      "Class 11 Annual Examination",
    ]);
    assert.deepEqual(getPreviousExamOptions("Undergraduate (UG)"), [
      "Class 12 Board Examination",
      "Previous semester / year examination",
    ]);
    assert.deepEqual(getPreviousExamOptions("Postgraduate (PG)"), [
      "Graduation / Previous qualifying degree examination",
    ]);
  });

  it("asks for a previous board only for board-based examinations", () => {
    assert.equal(
      previousExamNeedsBoard("Class 10 Madhyamik / Equivalent Board Examination"),
      true,
    );
    assert.equal(previousExamNeedsBoard("Class 12 Board Examination"), true);
    assert.equal(previousExamNeedsBoard("Class 7 Annual Examination"), false);
    assert.equal(previousExamNeedsBoard("Previous semester / year examination"), false);
    assert.equal(
      previousExamNeedsBoard("Graduation / Previous qualifying degree examination"),
      false,
    );
  });
});

describe("Scholarship Finder level matching", () => {
  it("shows only pre-matric and applicable minority programmes for Class 8", () => {
    assert.deepEqual(ids(findScholarships(profile)), [
      "aikyashree",
      "oasis-pre-matric",
    ]);
  });

  it("adds PM YASASVI for Class 10", () => {
    const matches = findScholarships({
      ...profile,
      currentLevel: "Class 10",
      previousExam: "Class 9 Annual Examination",
      category: "OBC-A",
    });
    assert.deepEqual(ids(matches), [
      "aikyashree",
      "oasis-pre-matric",
      "pm-yasasvi-school",
    ]);
  });

  it("adds Class 11 and 12 higher-secondary programmes", () => {
    const class11 = findScholarships({
      ...profile,
      currentLevel: "Class 11",
      previousExam: "Class 10 Madhyamik / Equivalent Board Examination",
      previousBoard: "WBBSE",
      stream: "Science",
      category: "OBC-A",
    });
    assert.deepEqual(ids(class11), [
      "aikyashree",
      "oasis-post-matric",
      "pm-yasasvi-school",
      "svmcm",
    ]);

    const class12 = findScholarships({
      ...profile,
      currentLevel: "Class 12",
      previousExam: "Class 11 Annual Examination",
      stream: "Commerce",
      category: "OBC-A",
    });
    assert.deepEqual(ids(class12), [
      "aikyashree",
      "oasis-post-matric",
      "pm-yasasvi-school",
      "svmcm",
    ]);
  });

  it("shows UG programmes without school-level PM YASASVI", () => {
    const matches = findScholarships({
      ...profile,
      currentLevel: "Undergraduate (UG)",
      previousExam: "Class 12 Board Examination",
      previousBoard: "CBSE",
      stream: "Science",
      category: "OBC-A",
    });
    assert.deepEqual(ids(matches), [
      "aikyashree",
      "oasis-post-matric",
      "svmcm",
    ]);
  });

  it("returns no irrelevant recommendation when no programme applies", () => {
    assert.deepEqual(findScholarships({ ...profile, currentLevel: "" }), []);
  });

  it("uses conservative statuses and does not claim confirmed eligibility", () => {
    const matches = findScholarships({
      ...profile,
      currentLevel: "Class 11",
      previousExam: "Class 10 Madhyamik / Equivalent Board Examination",
      previousBoard: "WBBSE",
      stream: "Science",
      category: "OBC-A",
    });

    assert.ok(matches.every((item) =>
      ["Likely Eligible", "More Information Needed", "Not Eligible"].includes(item.status),
    ));
    assert.ok(matches.every((item) => item.missingRequirements.length > 0));
  });

  it("marks a category mismatch as not eligible only for relevant schemes", () => {
    const matches = findScholarships({
      ...profile,
      currentLevel: "Class 10",
      previousExam: "Class 9 Annual Examination",
      category: "General",
    });

    assert.equal(
      matches.find((item) => item.id === "oasis-pre-matric").status,
      "Not Eligible",
    );
    assert.equal(
      matches.find((item) => item.id === "pm-yasasvi-school").status,
      "Not Eligible",
    );
  });

  it("keeps official links and verified dates available", () => {
    const matches = findScholarships(profile);
    assert.ok(matches.every((item) => item.applicationUrl.startsWith("https://")));
    assert.ok(matches.every((item) => item.sourceUrl.startsWith("https://")));
    assert.ok(matches.every((item) => item.lastVerified));
  });
});

describe("Scholarship Finder interface", () => {
  it("uses the compact primary fields and global theme tokens", async () => {
    const component = await readFile(
      new URL("../src/components/ScholarshipFinder.tsx", import.meta.url),
      "utf8",
    );
    const css = await readFile(
      new URL("../src/app/globals.css", import.meta.url),
      "utf8",
    );

    for (const field of [
      "currentLevel",
      "previousExam",
      "currentBoard",
      "previousBoard",
      "passingYear",
      "previousMarks",
      "stream",
      "gender",
      "category",
      "domicileState",
      "annualIncome",
      "approximateIncome",
    ]) {
      assert.match(component, new RegExp(`profile\\.${field}`));
    }

    assert.doesNotMatch(component, /marksType|maxMarks|disability/);
    assert.match(component, /getPreviousExamOptions/);
    assert.match(component, /previousExamNeedsBoard/);
    assert.match(component, /Save Scholarship/);
    assert.match(component, /Official application link/);

    const scholarshipCss = css.slice(
      css.indexOf(".scholarship-page"),
      css.indexOf("@media(max-width:940px)", css.indexOf(".scholarship-page")),
    );
    assert.doesNotMatch(scholarshipCss, /#[0-9a-f]{3,8}/i);
    assert.match(scholarshipCss, /var\(--panel\)/);
    assert.match(scholarshipCss, /var\(--purple\)/);
  });
});
