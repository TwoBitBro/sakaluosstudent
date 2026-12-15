export type ScholarshipProfile = {
  currentLevel: string;
  previousExam: string;
  currentBoard: string;
  previousBoard: string;
  passingYear: string;
  marksType: "Percentage" | "CGPA" | "Marks" | "";
  previousMarks: string;
  maxMarks: string;
  stream: string;
  gender: string;
  category: string;
  minority: string;
  disability: string;
  domicileState: string;
  annualIncome: string;
  approximateIncome: string;
};

export type EligibilityStatus =
  | "ELIGIBLE"
  | "LIKELY ELIGIBLE"
  | "MORE INFORMATION NEEDED"
  | "NOT ELIGIBLE";

export type ScholarshipMatch = {
  id: string;
  name: string;
  provider: string;
  amount: string;
  eligibility: string;
  deadline: string;
  applicationUrl: string;
  sourceUrl: string;
  status: EligibilityStatus;
  reason: string;
  whyEligible: string;
  mandatoryConditions: string[];
  missingRequirements: string[];
  documents: string[];
  freshRenewal: string;
  details: string;
  lastVerified: string;
  verificationNote: string;
  eligibilityRules: {
    eligibleLevels: string[];
    minimumMarks: string;
    incomeRestriction: string;
    eligibleStates: string[];
    categoryRestrictions: string[];
    genderRestrictions: string[];
    eligibleBoards: string[];
    applicationOpening: string;
    applicationClosing: string;
  };
};

export const SCHOLARSHIP_INFORMATION_VERIFIED_ON = "December 15, 2026";

const svmcmUrl = "https://svmcm.wb.gov.in/";
const aikyashreeUrl = "https://aikyashree.wb.gov.in/";
const oasisUrl = "https://oasis.wb.gov.in/";
const nspApplicationUrl =
  "https://scholarships.gov.in/otrapplication/#/login-page";
const yasasviGuidelinesUrl =
  "https://scholarships.gov.in/public/schemeGuidelines/3061_G.pdf";

const westBengalLevels = [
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
  "Class 11",
  "Class 12",
  "Undergraduate (UG)",
  "Postgraduate (PG)",
];

const upperLevel = [
  "Class 11",
  "Class 12",
  "Undergraduate (UG)",
  "Postgraduate (PG)",
];

const postMatricLevels = [
  "Class 11",
  "Class 12",
  "Undergraduate (UG)",
  "Postgraduate (PG)",
];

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

type ScholarshipRecord = {
  id: string;
  name: string;
  provider: string;
  amount: string;
  eligibility: string;
  deadline: string;
  applicationUrl: string;
  sourceUrl: string;
  mandatoryConditions: string[];
  documents: string[];
  freshRenewal: string;
  details: string;
  verificationNote: string;
  eligibilityRules: ScholarshipMatch["eligibilityRules"];
};

const records: ScholarshipRecord[] = [
  {
    id: "svmcm",
    name: "Swami Vivekananda Merit-cum-Means Scholarship (SVMCM)",
    provider: "West Bengal Government",
    amount: "Amount varies by course and level; verify the current SVMCM notice.",
    eligibility:
      "For West Bengal students in eligible higher-secondary, undergraduate or postgraduate courses, subject to the current income and academic criteria.",
    deadline: "Check the official SVMCM portal for the current cycle.",
    applicationUrl: svmcmUrl,
    sourceUrl: svmcmUrl,
    mandatoryConditions: [
      "West Bengal domicile",
      "Class 11, Class 12, UG or PG study",
      "Family income within the applicable SVMCM limit",
    ],
    documents: [
      "Domicile certificate",
      "Income certificate",
      "Current academic records",
      "Bank account details",
    ],
    freshRenewal: "Fresh and renewal rules are shown separately on the official portal.",
    details:
      "SVMCM is a West Bengal merit-cum-means programme. Course-specific academic thresholds and institution rules can differ, so the official portal remains the final authority.",
    verificationNote:
      "The official portal was used as the source. Course-specific marks and institution rules must be confirmed for the current cycle.",
    eligibilityRules: {
      eligibleLevels: upperLevel,
      minimumMarks: "Course-specific academic threshold; verify the current SVMCM notice.",
      incomeRestriction: "Applicable income limit; the verified summary uses a ₹2.5 lakh ceiling.",
      eligibleStates: ["West Bengal"],
      categoryRestrictions: ["No category restriction shown in the verified summary."],
      genderRestrictions: ["No gender restriction shown in the verified summary."],
      eligibleBoards: ["No board restriction shown in the verified summary."],
      applicationOpening: "Check the official SVMCM portal for the current cycle.",
      applicationClosing: "Check the official SVMCM portal for the current cycle.",
    },
  },
  {
    id: "aikyashree",
    name: "Aikyashree Minority Scholarship",
    provider: "West Bengal Government",
    amount: "Amount varies by scholarship component; verify the current portal.",
    eligibility:
      "For eligible minority students domiciled in West Bengal, subject to the current income and course rules.",
    deadline: "Check the official Aikyashree portal for the current cycle.",
    applicationUrl: aikyashreeUrl,
    sourceUrl: aikyashreeUrl,
    mandatoryConditions: [
      "West Bengal domicile",
      "Minority status",
      "Family income within the applicable Aikyashree limit",
    ],
    documents: [
      "Minority certificate",
      "Domicile certificate",
      "Income certificate",
      "Current academic records",
      "Bank account details",
    ],
    freshRenewal: "Fresh and renewal applications have separate official categories.",
    details:
      "Aikyashree provides state scholarships for eligible minority students. The current portal should be checked for the exact component and academic level.",
    verificationNote:
      "The official Aikyashree URL is retained, but its host was not reachable during the current verification check. Confirm the portal and current component before applying.",
    eligibilityRules: {
      eligibleLevels: westBengalLevels,
      minimumMarks: "Course-specific academic threshold; verify the current Aikyashree portal.",
      incomeRestriction: "Applicable income limit; the verified summary uses a ₹2 lakh ceiling.",
      eligibleStates: ["West Bengal"],
      categoryRestrictions: ["Minority status required; no separate category restriction shown."],
      genderRestrictions: ["No gender restriction shown in the verified summary."],
      eligibleBoards: ["No board restriction shown in the verified summary."],
      applicationOpening: "Check the official Aikyashree portal for the current cycle.",
      applicationClosing: "Check the official Aikyashree portal for the current cycle.",
    },
  },
  {
    id: "oasis-pre-matric",
    name: "OASIS Pre-Matric Scholarship (SC / ST / OBC)",
    provider: "West Bengal Government",
    amount: "Not stated in the current official notice.",
    eligibility:
      "For West Bengal SC, ST and OBC students studying in pre-matric classes, subject to the full OASIS scheme rules.",
    deadline: "Applications for 2026–27 are open; closing date not verified.",
    applicationUrl: oasisUrl,
    sourceUrl: oasisUrl,
    mandatoryConditions: [
      "West Bengal domicile",
      "SC, ST, OBC-A or OBC-B category",
      "Pre-matric school level",
    ],
    documents: [
      "Category certificate",
      "Domicile certificate",
      "Income certificate",
      "School records",
      "Bank account details",
    ],
    freshRenewal: "Fresh and renewal options are listed on OASIS.",
    details:
      "OASIS lists pre-matric scholarship groups for SC, ST and OBC students. The public notice does not show every class, income and document condition.",
    verificationNote:
      "The official OASIS portal was used as the source. Full scheme-specific conditions require confirmation there.",
    eligibilityRules: {
      eligibleLevels: schoolLevels,
      minimumMarks: "Scheme-specific academic threshold; verify OASIS.",
      incomeRestriction: "Scheme-specific income limit; verify OASIS.",
      eligibleStates: ["West Bengal"],
      categoryRestrictions: ["SC", "ST", "OBC-A", "OBC-B"],
      genderRestrictions: ["No gender restriction shown in the verified summary."],
      eligibleBoards: ["No board restriction shown in the verified summary."],
      applicationOpening: "Applications for 2026–27 are open.",
      applicationClosing: "Closing date not verified.",
    },
  },
  {
    id: "oasis-post-matric",
    name: "OASIS Post-Matric Scholarship (SC / ST / OBC)",
    provider: "West Bengal Government",
    amount: "Not stated in the current official notice.",
    eligibility:
      "For West Bengal SC, ST and OBC students studying in post-matric classes or courses, subject to the full OASIS scheme rules.",
    deadline: "Applications for 2026–27 are open; closing date not verified.",
    applicationUrl: oasisUrl,
    sourceUrl: oasisUrl,
    mandatoryConditions: [
      "West Bengal domicile",
      "SC, ST, OBC-A or OBC-B category",
      "Post-matric Class 11, Class 12, UG or PG level",
    ],
    documents: [
      "Category certificate",
      "Domicile certificate",
      "Income certificate",
      "Current academic records",
      "Bank account details",
    ],
    freshRenewal: "Fresh and renewal options are listed on OASIS.",
    details:
      "OASIS lists post-matric scholarship groups for SC, ST and OBC students. The public notice does not show every class, income and document condition.",
    verificationNote:
      "The official OASIS portal was used as the source. Full scheme-specific conditions require confirmation there.",
    eligibilityRules: {
      eligibleLevels: postMatricLevels,
      minimumMarks: "Scheme-specific academic threshold; verify OASIS.",
      incomeRestriction: "Scheme-specific income limit; verify OASIS.",
      eligibleStates: ["West Bengal"],
      categoryRestrictions: ["SC", "ST", "OBC-A", "OBC-B"],
      genderRestrictions: ["No gender restriction shown in the verified summary."],
      eligibleBoards: ["No board restriction shown in the verified summary."],
      applicationOpening: "Applications for 2026–27 are open.",
      applicationClosing: "Closing date not verified.",
    },
  },
  {
    id: "pm-yasasvi-school",
    name: "PM YASASVI — Top Class Education in Schools",
    provider: "Central Government / NSP",
    amount: "Not stated in the NSP scheme listing.",
    eligibility:
      "For eligible OBC, EBC and DNT school students, subject to the official guideline's class, income and school conditions.",
    deadline: "December 31, 2026 (student application deadline).",
    applicationUrl: nspApplicationUrl,
    sourceUrl: yasasviGuidelinesUrl,
    mandatoryConditions: [
      "OBC, EBC or DNT category",
      "Eligible school class",
      "Income and academic conditions in the official guideline",
    ],
    documents: [
      "Category certificate",
      "Income certificate",
      "School records",
      "Bank account details",
    ],
    freshRenewal: "The official NSP guideline determines fresh and renewal eligibility.",
    details:
      "The NSP listing names OBC, EBC and DNT students and links to the official PM YASASVI guideline. Full class, income and school conditions are in that guideline.",
    verificationNote:
      "The NSP listing and official guideline were used as the source. Confirm the current cycle's full conditions before applying.",
    eligibilityRules: {
      eligibleLevels: ["Class 9", "Class 10", "Class 11", "Class 12"],
      minimumMarks: "Academic threshold in the official PM YASASVI guideline.",
      incomeRestriction: "Income limit in the official PM YASASVI guideline.",
      eligibleStates: ["All states; current-cycle availability may vary."],
      categoryRestrictions: ["OBC", "EBC", "DNT"],
      genderRestrictions: ["No gender restriction shown in the verified summary."],
      eligibleBoards: ["No board restriction shown in the verified summary."],
      applicationOpening: "Check the official NSP listing for the current cycle.",
      applicationClosing: "December 31, 2026 (student application deadline).",
    },
  },
];

function hasIncome(profile: ScholarshipProfile): boolean {
  return Boolean(profile.annualIncome || profile.approximateIncome);
}

function incomeWithin(profile: ScholarshipProfile, limit: number): boolean | null {
  if (profile.approximateIncome) {
    const amount = Number(profile.approximateIncome);
    if (Number.isFinite(amount) && amount >= 0) return amount <= limit;
  }

  const band = profile.annualIncome;
  if (!band || band === "Prefer not to say") return null;
  if (band === "Below ₹1 lakh") return limit >= 100_000;
  if (band === "₹1–2 lakh") return limit >= 200_000;
  if (band === "₹2–2.5 lakh") return limit >= 250_000;
  return false;
}

function isOasisCategory(category: string): boolean {
  return ["SC", "ST", "OBC-A", "OBC-B"].includes(category);
}

function unknownCategory(category: string): boolean {
  return !category || ["Other", "Prefer not to say"].includes(category);
}

function buildMatch(
  record: ScholarshipRecord,
  status: EligibilityStatus,
  reason: string,
  whyEligible: string,
  missingRequirements: string[],
): ScholarshipMatch {
  return {
    id: record.id,
    name: record.name,
    provider: record.provider,
    amount: record.amount,
    eligibility: record.eligibility,
    deadline: record.deadline,
    applicationUrl: record.applicationUrl,
    sourceUrl: record.sourceUrl,
    status,
    reason,
    whyEligible,
    mandatoryConditions: record.mandatoryConditions,
    missingRequirements,
    documents: record.documents,
    freshRenewal: record.freshRenewal,
    details: record.details,
    lastVerified: SCHOLARSHIP_INFORMATION_VERIFIED_ON,
    verificationNote: record.verificationNote,
    eligibilityRules: record.eligibilityRules,
  };
}

function matchSvmcm(profile: ScholarshipProfile): ScholarshipMatch {
  const record = records[0];
  const withinIncome = incomeWithin(profile, 250_000);

  if (!profile.domicileState) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "Domicile state is missing.",
      "",
      ["Domicile state"],
    );
  }
  if (profile.domicileState !== "West Bengal") {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "SVMCM is a West Bengal scholarship and the selected domicile state is different.",
      "",
      [],
    );
  }
  if (!profile.currentLevel) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "Current class or education level is missing.",
      "",
      ["Current class / education level"],
    );
  }
  if (!upperLevel.includes(profile.currentLevel)) {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "The selected current level is outside the SVMCM higher-secondary, UG or PG groups.",
      "",
      [],
    );
  }
  if (withinIncome === false) {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "The selected income is above the SVMCM income ceiling used by this finder.",
      "",
      [],
    );
  }
  if (!hasIncome(profile) || withinIncome === null) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "West Bengal domicile and an eligible level match, but annual family income is missing.",
      "",
      ["Annual family income"],
    );
  }

  return buildMatch(
    record,
    "LIKELY ELIGIBLE",
    "West Bengal domicile, an eligible level and the SVMCM income ceiling match. Course-specific academic and institution rules still need checking.",
    "Your state, current level and income match the verified SVMCM summary.",
    ["Confirm the current course-specific academic threshold and institution rules"],
  );
}

function matchAikyashree(profile: ScholarshipProfile): ScholarshipMatch {
  const record = records[1];
  const withinIncome = incomeWithin(profile, 200_000);

  if (!profile.domicileState) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "Domicile state is missing.",
      "",
      ["Domicile state"],
    );
  }
  if (profile.domicileState !== "West Bengal") {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "Aikyashree is a West Bengal scholarship and the selected domicile state is different.",
      "",
      [],
    );
  }
  if (!profile.currentLevel) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "Current class or education level is missing.",
      "",
      ["Current class / education level"],
    );
  }
  if (profile.minority === "No") {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "The selected minority status does not match the Aikyashree minority requirement.",
      "",
      [],
    );
  }
  if (!westBengalLevels.includes(profile.currentLevel)) {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "The selected current level is outside the Aikyashree study groups.",
      "",
      [],
    );
  }
  if (withinIncome === false) {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "The selected income is above the Aikyashree income ceiling used by this finder.",
      "",
      [],
    );
  }
  if (!profile.minority || profile.minority === "Prefer not to say") {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "West Bengal domicile and an eligible level match, but minority status is missing.",
      "",
      ["Minority status"],
    );
  }
  if (!hasIncome(profile) || withinIncome === null) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "Domicile, minority status and an eligible level match, but annual family income is missing.",
      "",
      ["Annual family income"],
    );
  }

  return buildMatch(
    record,
    "LIKELY ELIGIBLE",
    "West Bengal domicile, minority status, eligible level and income ceiling match the available Aikyashree summary. The current official host was unreachable, so confirm the portal before applying.",
    "Your profile matches the verified Aikyashree domicile, minority, level and income conditions.",
    ["Confirm the current official Aikyashree portal and component"],
  );
}

function matchOasis(
  profile: ScholarshipProfile,
  stage: "pre" | "post",
): ScholarshipMatch {
  const record = records[stage === "pre" ? 2 : 3];
  const category = profile.category;

  if (!profile.domicileState) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "Domicile state is missing.",
      "",
      ["Domicile state"],
    );
  }
  if (profile.domicileState !== "West Bengal") {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "OASIS is a West Bengal scholarship and the selected domicile state is different.",
      "",
      [],
    );
  }
  if (!category || unknownCategory(category)) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "West Bengal domicile matches, but the category needed for OASIS is missing.",
      "",
      ["Category / caste"],
    );
  }
  if (!isOasisCategory(category)) {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "The selected category is outside the SC, ST, OBC-A and OBC-B groups listed by OASIS.",
      "",
      [],
    );
  }

  if (!profile.currentLevel) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "Current class or education level is missing.",
      "",
      ["Current class / education level"],
    );
  }
  const isPre = schoolLevels.includes(profile.currentLevel);
  const isPost = postMatricLevels.includes(profile.currentLevel);
  const stageMatches = stage === "pre" ? isPre : isPost;
  if (!stageMatches) {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      stage === "pre"
        ? "The selected level is beyond the OASIS pre-matric stage."
        : "The selected level is below the OASIS post-matric stage.",
      "",
      [],
    );
  }

  return buildMatch(
    record,
    "LIKELY ELIGIBLE",
    "West Bengal domicile, category and school stage match. Income, academic and document conditions still need checking on OASIS.",
    "Your state, category and pre-/post-matric stage match the verified OASIS summary.",
    ["Confirm income ceiling", "Confirm scheme-specific academic rules", "Confirm current document checklist"],
  );
}

function matchYasasvi(profile: ScholarshipProfile): ScholarshipMatch {
  const record = records[4];
  const category = profile.category;
  const yasasviLevels = ["Class 9", "Class 10", "Class 11", "Class 12"];

  if (category && ["General", "SC", "ST", "Other", "Prefer not to say"].includes(category)) {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "The current NSP listing names OBC, EBC and DNT students, not the selected category.",
      "",
      [],
    );
  }
  if (!category || unknownCategory(category)) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "The scheme is for OBC, EBC or DNT students, but the category is missing.",
      "",
      ["Category / caste"],
    );
  }
  if (!profile.currentLevel) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "Current class or education level is missing.",
      "",
      ["Current class / education level"],
    );
  }
  if (!yasasviLevels.includes(profile.currentLevel)) {
    return buildMatch(
      record,
      "NOT ELIGIBLE",
      "The selected level is outside the school-level PM YASASVI group.",
      "",
      [],
    );
  }
  if (!profile.domicileState) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "Domicile state is missing.",
      "",
      ["Domicile state"],
    );
  }
  if (["Rajasthan", "Kerala", "Karnataka"].includes(profile.domicileState)) {
    return buildMatch(
      record,
      "MORE INFORMATION NEEDED",
      "The NSP listing says applicants from this state must check current-cycle availability before applying.",
      "",
      ["Confirm current-cycle state availability"],
    );
  }

  return buildMatch(
    record,
    "LIKELY ELIGIBLE",
    "The selected OBC category and school level match the current NSP listing. Income, marks, school and certificate conditions still need verification.",
    "Your OBC category and school level match the verified NSP listing.",
    ["Confirm income ceiling", "Confirm academic marks", "Confirm school and certificate rules"],
  );
}

export function findScholarships(profile: ScholarshipProfile): ScholarshipMatch[] {
  return [
    matchSvmcm(profile),
    matchAikyashree(profile),
    matchOasis(profile, "pre"),
    matchOasis(profile, "post"),
    matchYasasvi(profile),
  ];
}
