import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findScholarships } from "../src/lib/scholarships.ts";

const profile = {
  currentClass: "Class 9",
  previousExamClass: "Class 8",
  board: "WBBSE",
  passingYear: "2026",
  percentage: "82",
  gender: "Female",
  category: "SC",
  annualIncome: "",
  state: "West Bengal",
};

describe("Scholarship Finder matching", () => {
  it("keeps the OASIS class stages separate and avoids claiming approval", () => {
    const matches = findScholarships(profile);
    assert.equal(matches.find((item) => item.id === "oasis-pre-matric").status, "More Details Needed");
    assert.equal(matches.find((item) => item.id === "oasis-post-matric").status, "Not Eligible");
    assert.match(matches.find((item) => item.id === "oasis-pre-matric").reason, /confirm those on OASIS/);
  });

  it("does not treat EWS as OBC/EBC/DNT for PM YASASVI", () => {
    const matches = findScholarships({ ...profile, category: "EWS" });
    const yasasvi = matches.find((item) => item.id === "pm-yasasvi-school");
    assert.equal(yasasvi.status, "Not Eligible");
    assert.match(yasasvi.reason, /EWS is not treated as EBC/);
  });

  it("requires official confirmation when category or class stage is unknown", () => {
    const matches = findScholarships({ ...profile, category: "", currentClass: "Other" });
    assert.equal(matches.find((item) => item.id === "oasis-pre-matric").status, "More Details Needed");
    assert.equal(matches.find((item) => item.id === "oasis-post-matric").status, "More Details Needed");
    assert.equal(matches.find((item) => item.id === "pm-yasasvi-school").status, "More Details Needed");
  });

  it("does not match West Bengal state scholarships to another state", () => {
    const matches = findScholarships({ ...profile, state: "Assam" });
    assert.equal(matches.find((item) => item.id === "oasis-pre-matric").status, "Not Eligible");
    assert.equal(matches.find((item) => item.id === "oasis-post-matric").status, "Not Eligible");
  });

  it("uses only the official current notice for the PM YASASVI deadline", () => {
    const yasasvi = findScholarships({ ...profile, category: "OBC-A" }).find((item) => item.id === "pm-yasasvi-school");
    assert.equal(yasasvi.deadline, "December 31, 2026 (student application deadline).");
    assert.equal(yasasvi.applicationUrl, "https://scholarships.gov.in/ApplicationForm/");
  });
});
