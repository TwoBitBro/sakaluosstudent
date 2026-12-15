import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFile } from "node:fs/promises";
import { findScholarships } from "../src/lib/scholarships.ts";

const profile = {
  currentLevel: "Class 9",
  previousExam: "Class 10 Board Examination",
  currentBoard: "WBBSE",
  previousBoard: "WBBSE",
  passingYear: "2026",
  marksType: "Percentage",
  previousMarks: "82",
  maxMarks: "",
  stream: "Science",
  gender: "Female",
  category: "SC",
  minority: "No",
  disability: "No",
  domicileState: "West Bengal",
  annualIncome: "Below ₹1 lakh",
  approximateIncome: "",
};

describe("Scholarship Finder matching", () => {
  it("keeps the OASIS class stages separate and avoids claiming approval", () => {
    const matches = findScholarships(profile);
    assert.equal(matches.find((item) => item.id === "oasis-pre-matric").status, "LIKELY ELIGIBLE");
    assert.equal(matches.find((item) => item.id === "oasis-post-matric").status, "NOT ELIGIBLE");
    assert.match(matches.find((item) => item.id === "oasis-pre-matric").reason, /Income, academic and document/);
  });

  it("does not treat EWS as OBC/EBC/DNT for PM YASASVI", () => {
    const matches = findScholarships({ ...profile, category: "General" });
    const yasasvi = matches.find((item) => item.id === "pm-yasasvi-school");
    assert.equal(yasasvi.status, "NOT ELIGIBLE");
    assert.match(yasasvi.reason, /not the selected category/);
  });

  it("requires official confirmation when category or class stage is unknown", () => {
    const matches = findScholarships({ ...profile, category: "", currentLevel: "" });
    assert.equal(matches.find((item) => item.id === "oasis-pre-matric").status, "MORE INFORMATION NEEDED");
    assert.equal(matches.find((item) => item.id === "oasis-post-matric").status, "MORE INFORMATION NEEDED");
    assert.equal(matches.find((item) => item.id === "pm-yasasvi-school").status, "MORE INFORMATION NEEDED");
  });

  it("returns more-information status when the current level is missing", () => {
    const matches = findScholarships({
      ...profile,
      currentLevel: "",
      category: "OBC-A",
    });

    assert.ok(matches.every((item) => item.status === "MORE INFORMATION NEEDED"));
    assert.ok(matches.every((item) =>
      item.missingRequirements.includes("Current class / education level"),
    ));
  });

  it("does not match West Bengal state scholarships to another state", () => {
    const matches = findScholarships({ ...profile, domicileState: "Assam" });
    assert.equal(matches.find((item) => item.id === "oasis-pre-matric").status, "NOT ELIGIBLE");
    assert.equal(matches.find((item) => item.id === "oasis-post-matric").status, "NOT ELIGIBLE");
  });

  it("uses only the official current notice for the PM YASASVI deadline", () => {
    const yasasvi = findScholarships({ ...profile, category: "OBC-A" }).find((item) => item.id === "pm-yasasvi-school");
    assert.equal(yasasvi.deadline, "December 31, 2026 (student application deadline).");
    assert.equal(
      yasasvi.applicationUrl,
      "https://scholarships.gov.in/otrapplication/#/login-page",
    );
  });

  it("uses exact structured statuses and conservative missing-information handling", () => {
    const matches = findScholarships({
      ...profile,
      currentLevel: "Class 12",
      category: "",
      annualIncome: "",
      approximateIncome: "",
      minority: "",
    });

    assert.deepEqual(
      matches.map((item) => item.status),
      [
        "MORE INFORMATION NEEDED",
        "MORE INFORMATION NEEDED",
        "MORE INFORMATION NEEDED",
        "MORE INFORMATION NEEDED",
        "MORE INFORMATION NEEDED",
      ],
    );
    assert.ok(matches.every((item) => item.mandatoryConditions.length > 0));
    assert.ok(matches.every((item) => item.missingRequirements.length > 0));
  });

  it("keeps Aikyashree likely while the official host is unreachable", () => {
    const matches = findScholarships({
      ...profile,
      currentLevel: "Class 12",
      category: "General",
      minority: "Yes",
      annualIncome: "Below ₹1 lakh",
    });
    const aikyashree = matches.find((item) => item.id === "aikyashree");

    assert.equal(aikyashree.status, "LIKELY ELIGIBLE");
    assert.match(aikyashree.whyEligible, /domicile, minority, level and income/);
  });

  it("keeps official links and structured rule fields available", () => {
    const matches = findScholarships(profile);

    assert.ok(matches.every((item) => item.applicationUrl.startsWith("https://")));
    assert.ok(matches.every((item) => item.sourceUrl.startsWith("https://")));
    assert.ok(matches.every((item) => item.eligibilityRules.eligibleLevels.length > 0));
    assert.ok(matches.every((item) => item.eligibilityRules.applicationOpening));
    assert.ok(matches.every((item) => item.eligibilityRules.applicationClosing));
  });
});

describe("Scholarship Finder interface", () => {
  it("renders the required form sections and uses global theme tokens", async () => {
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
      "marksType",
      "previousMarks",
      "stream",
      "gender",
      "category",
      "minority",
      "disability",
      "domicileState",
      "annualIncome",
      "approximateIncome",
    ]) {
      assert.match(component, new RegExp(`profile\\.${field}`));
    }

    assert.match(component, /Academic information/);
    assert.match(component, /Personal eligibility/);
    assert.match(component, /Financial information/);
    assert.match(component, /Save Scholarship/);
    assert.match(component, /Official apply link/);
    assert.match(component, /Application dates/);

    const scholarshipCss = css.slice(
      css.indexOf(".scholarship-page"),
      css.indexOf("@media(max-width:940px)", css.indexOf(".scholarship-page")),
    );
    assert.doesNotMatch(scholarshipCss, /#[0-9a-f]{3,8}/i);
    assert.match(scholarshipCss, /var\(--panel\)/);
    assert.match(scholarshipCss, /var\(--purple\)/);
    assert.match(css, /@media\(max-width:700px\)\{\.scholarship-form-card/);
  });
});
