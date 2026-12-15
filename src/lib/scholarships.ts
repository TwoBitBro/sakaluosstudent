export type ScholarshipProfile = {
  currentLevel: string;
  previousExam: string;
  currentBoard: string;
  previousBoard: string;
  passingYear: string;
  previousMarks: string;
  stream: string;
  gender: string;
  category: string;
  minority: string;
  domicileState: string;
  annualIncome: string;
  approximateIncome: string;
};

export type EligibilityStatus =
  | "Eligible"
  | "Likely Eligible"
  | "More Information Needed"
  | "Not Eligible";

export type ScholarshipMatch = {
  id: string;
  name: string;
  provider: string;
  status: EligibilityStatus;
  reason: string;
  missingRequirements: string[];
  deadline: string;
  applicationUrl: string;
  sourceUrl: string;
  lastVerified: string;
  verificationNote: string;
};

export const SCHOLARSHIP_INFORMATION_VERIFIED_ON = "December 15, 2026";

const svmcmUrl = "https://svmcm.wb.gov.in/";
const aikyashreeUrl = "https://aikyashree.wb.gov.in/";
const oasisUrl = "https://oasis.wb.gov.in/";
const nspApplicationUrl =
  "https://scholarships.gov.in/otrapplication/#/login-page";
const yasasviGuidelinesUrl =
  "https://scholarships.gov.in/public/schemeGuidelines/3061_G.pdf";

const schoolLevels = [
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
];

const postMatricLevels = [
  "Class 11",
  "Class 12",
  "Undergraduate (UG)",
  "Postgraduate (PG)",
];

const upperLevels = [
  "Class 11",
  "Class 12",
  "Undergraduate (UG)",
  "Postgraduate (PG)",
];

const allLevels = [...schoolLevels, ...postMatricLevels];

type ScholarshipRecord = {
  id: string;
  name: string;
  provider: string;
  eligibleLevels: string[];
  domicile: "West Bengal" | "All states";
  categoryRule: "None" | "OASIS" | "YASASVI";
  minorityRequired: boolean;
  courseRequired: boolean;
  verificationRequired: boolean;
  deadline: string;
  applicationUrl: string;
  sourceUrl: string;
  verificationNote: string;
};

const records: ScholarshipRecord[] = [
  {
    id: "svmcm",
    name: "Swami Vivekananda Merit-cum-Means Scholarship (SVMCM)",
    provider: "West Bengal Government",
    eligibleLevels: upperLevels,
    domicile: "West Bengal",
    categoryRule: "None",
    minorityRequired: false,
    courseRequired: true,
    verificationRequired: true,
    deadline: "Verify the current SVMCM notice.",
    applicationUrl: svmcmUrl,
    sourceUrl: svmcmUrl,
    verificationNote:
      "The official SVMCM portal is the source. Course, marks, income and institution rules must be checked for the current cycle.",
  },
  {
    id: "aikyashree",
    name: "Aikyashree Minority Scholarship",
    provider: "West Bengal Government",
    eligibleLevels: allLevels,
    domicile: "West Bengal",
    categoryRule: "None",
    minorityRequired: true,
    courseRequired: true,
    verificationRequired: true,
    deadline: "Verify the current Aikyashree notice.",
    applicationUrl: aikyashreeUrl,
    sourceUrl: aikyashreeUrl,
    verificationNote:
      "The official host was unreachable during the latest check. Confirm the current Aikyashree component, course, marks, income and renewal rules before applying.",
  },
  {
    id: "oasis-pre-matric",
    name: "OASIS Pre-Matric Scholarship (SC / ST / OBC)",
    provider: "West Bengal Government",
    eligibleLevels: schoolLevels,
    domicile: "West Bengal",
    categoryRule: "OASIS",
    minorityRequired: false,
    courseRequired: false,
    verificationRequired: true,
    deadline: "Closing date not verified.",
    applicationUrl: oasisUrl,
    sourceUrl: oasisUrl,
    verificationNote:
      "The OASIS portal is the source. Confirm the current sub-scheme, marks, income, documents and renewal rules.",
  },
  {
    id: "oasis-post-matric",
    name: "OASIS Post-Matric Scholarship (SC / ST / OBC)",
    provider: "West Bengal Government",
    eligibleLevels: postMatricLevels,
    domicile: "West Bengal",
    categoryRule: "OASIS",
    minorityRequired: false,
    courseRequired: true,
    verificationRequired: true,
    deadline: "Closing date not verified.",
    applicationUrl: oasisUrl,
    sourceUrl: oasisUrl,
    verificationNote:
      "The OASIS portal is the source. Confirm the current sub-scheme, course, marks, income, documents and renewal rules.",
  },
  {
    id: "pm-yasasvi-school",
    name: "PM YASASVI — Top Class Education in Schools",
    provider: "Central Government / NSP",
    eligibleLevels: ["Class 9", "Class 10", "Class 11", "Class 12"],
    domicile: "All states",
    categoryRule: "YASASVI",
    minorityRequired: false,
    courseRequired: false,
    verificationRequired: true,
    deadline: "December 31, 2026 (student application deadline).",
    applicationUrl: nspApplicationUrl,
    sourceUrl: yasasviGuidelinesUrl,
    verificationNote:
      "The current NSP listing and official guideline are the sources. Confirm the current marks, income, school and renewal rules.",
  },
];

export function getPreviousExamOptions(currentLevel: string): string[] {
  if (currentLevel === "Class 11") {
    return ["Class 10 Madhyamik / Equivalent Board Examination"];
  }
  if (currentLevel === "Class 12") {
    return ["Class 11 Annual Examination"];
  }
  if (currentLevel === "Undergraduate (UG)") {
    return [
      "Class 12 Board Examination",
      "Previous semester / year examination",
    ];
  }
  if (currentLevel === "Postgraduate (PG)") {
    return ["Graduation / Previous qualifying degree examination"];
  }

  const grade = /^Class (\d+)$/.exec(currentLevel);
  if (grade) {
    const number = Number(grade[1]);
    if (number === 1) return ["Not applicable / starting level"];
    return [`Class ${number - 1} Annual Examination`];
  }

  return [];
}

export function previousExamNeedsBoard(previousExam: string): boolean {
  return [
    "Class 10 Madhyamik / Equivalent Board Examination",
    "Class 12 Board Examination",
  ].includes(previousExam);
}

function previousExamMatchesLevel(
  currentLevel: string,
  previousExam: string,
): boolean {
  return getPreviousExamOptions(currentLevel).includes(previousExam);
}

function isOasisCategory(category: string): boolean {
  return ["SC", "ST", "OBC-A", "OBC-B"].includes(category);
}

function isYasasviCategory(category: string): boolean {
  return ["OBC-A", "OBC-B"].includes(category);
}

function hasIncome(profile: ScholarshipProfile): boolean {
  return Boolean(profile.annualIncome || profile.approximateIncome);
}

function buildMatch(
  record: ScholarshipRecord,
  status: EligibilityStatus,
  reason: string,
  missingRequirements: string[],
): ScholarshipMatch {
  return {
    id: record.id,
    name: record.name,
    provider: record.provider,
    status,
    reason,
    missingRequirements,
    deadline: record.deadline,
    applicationUrl: record.applicationUrl,
    sourceUrl: record.sourceUrl,
    lastVerified: SCHOLARSHIP_INFORMATION_VERIFIED_ON,
    verificationNote: record.verificationNote,
  };
}

function matchRecord(
  record: ScholarshipRecord,
  profile: ScholarshipProfile,
): ScholarshipMatch {
  if (record.domicile === "West Bengal" && profile.domicileState !== "West Bengal") {
    return buildMatch(
      record,
      "Not Eligible",
      `${record.name} requires West Bengal domicile.`,
      [],
    );
  }

  if (
    record.id === "pm-yasasvi-school" &&
    ["Rajasthan", "Kerala", "Karnataka"].includes(profile.domicileState)
  ) {
    return buildMatch(
      record,
      "More Information Needed",
      "The current NSP listing requires these students to wait for current-cycle availability.",
      ["Current-cycle state availability"],
    );
  }

  if (record.categoryRule === "OASIS") {
    if (!profile.category) {
      return buildMatch(
        record,
        "More Information Needed",
        "OASIS category eligibility is not yet known.",
        ["Category / caste"],
      );
    }
    if (!isOasisCategory(profile.category)) {
      return buildMatch(
        record,
        "Not Eligible",
        "The selected category is outside the OASIS SC, ST, OBC-A and OBC-B groups.",
        [],
      );
    }
  }

  if (record.categoryRule === "YASASVI") {
    if (!profile.category) {
      return buildMatch(
        record,
        "More Information Needed",
        "PM YASASVI category eligibility is not yet known.",
        ["Category / caste"],
      );
    }
    if (!isYasasviCategory(profile.category)) {
      return buildMatch(
        record,
        "Not Eligible",
        "The selected category is outside the OBC category group shown for PM YASASVI.",
        [],
      );
    }
  }

  if (record.minorityRequired && profile.minority === "No") {
    return buildMatch(
      record,
      "Not Eligible",
      "Aikyashree requires minority status.",
      [],
    );
  }

  const missing: string[] = [];
  if (!profile.previousExam || !previousExamMatchesLevel(profile.currentLevel, profile.previousExam)) {
    missing.push("Previous qualifying examination");
  }
  if (!profile.currentBoard) missing.push("Current education board");
  if (
    previousExamNeedsBoard(profile.previousExam) &&
    !profile.previousBoard
  ) {
    missing.push("Previous examination board");
  }
  if (!profile.passingYear) missing.push("Passing year");
  if (!profile.previousMarks) missing.push("Previous exam percentage");
  if (!hasIncome(profile)) missing.push("Annual family income");
  if (record.courseRequired && !profile.stream) {
    missing.push("Current stream / course");
  }
  if (record.minorityRequired && !profile.minority) {
    missing.push("Minority status");
  }

  missing.push(
    "Minimum marks threshold",
    "Official income limit",
    "Fresh / renewal status",
  );
  if (record.courseRequired) missing.push("Course and institution eligibility");
  if (record.verificationRequired) missing.push("Current official rule verification");

  if (missing.includes("Previous qualifying examination")) {
    return buildMatch(
      record,
      "More Information Needed",
      "The current level and previous qualifying examination need to match before eligibility can be checked.",
      missing,
    );
  }

  if (
    missing.some((item) =>
      [
        "Current education board",
        "Previous examination board",
        "Passing year",
        "Previous exam percentage",
        "Annual family income",
        "Current stream / course",
        "Minority status",
      ].includes(item),
    )
  ) {
    return buildMatch(
      record,
      "More Information Needed",
      "The current level and verified mandatory conditions match, but important student information is still missing.",
      missing,
    );
  }

  return buildMatch(
    record,
    "Likely Eligible",
    "The current level, qualifying examination and known mandatory conditions match. Official marks, income, course and renewal rules still need verification.",
    missing,
  );
}

export function findScholarships(profile: ScholarshipProfile): ScholarshipMatch[] {
  if (!profile.currentLevel) return [];

  return records
    .filter((record) => record.eligibleLevels.includes(profile.currentLevel))
    .map((record) => matchRecord(record, profile));
}
