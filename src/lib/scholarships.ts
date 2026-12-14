export type ScholarshipProfile = {
  currentClass: string;
  previousExamClass: string;
  board: string;
  passingYear: string;
  percentage: string;
  gender: string;
  category: string;
  annualIncome: string;
  state: string;
};

export type EligibilityStatus = "Likely Eligible" | "More Details Needed" | "Not Eligible";

export type ScholarshipMatch = {
  id: string;
  name: string;
  amount: string;
  eligibility: string;
  deadline: string;
  applicationUrl: string;
  sourceUrl: string;
  status: EligibilityStatus;
  reason: string;
};

export const SCHOLARSHIP_INFORMATION_VERIFIED_ON = "December 14, 2026";

const oasisUrl = "https://oasis.wb.gov.in/";
const nspSchemesUrl = "https://scholarships.gov.in/All-Scholarships";
const nspApplicationUrl = "https://scholarships.gov.in/ApplicationForm/";
const yasasviGuidelinesUrl = "https://scholarships.gov.in/public/schemeGuidelines/3061_G.pdf";

function currentGrade(value: string): number | null {
  const match = /^Class (\d+)$/.exec(value);
  return match ? Number(match[1]) : null;
}

function oasisMatch(
  profile: ScholarshipProfile,
  stage: "pre" | "post",
): Pick<ScholarshipMatch, "status" | "reason"> {
  const grade = currentGrade(profile.currentClass);
  const category = profile.category;
  const hasOasisCategory = ["SC", "ST", "OBC-A", "OBC-B"].includes(category);
  const unknownCategory = !category || category === "Other" || category === "Prefer not to say";

  if (profile.state !== "West Bengal") {
    return {
      status: "Not Eligible",
      reason: "OASIS is the West Bengal state scholarship portal; the selected state is different.",
    };
  }

  if (!unknownCategory && !hasOasisCategory) {
    return {
      status: "Not Eligible",
      reason: "The current OASIS notice lists SC, ST and OBC scholarship groups, not the selected category.",
    };
  }

  if (stage === "pre" && grade !== null && grade > 10) {
    return {
      status: "Not Eligible",
      reason: "This is the pre-matric option; the selected class is beyond Class 10.",
    };
  }

  if (stage === "post" && grade !== null && grade <= 10) {
    return {
      status: "Not Eligible",
      reason: "This is the post-matric option; the selected class is Class 10 or below.",
    };
  }

  if (unknownCategory || grade === null) {
    return {
      status: "More Details Needed",
      reason: "The official notice includes this scholarship group, but the selected category or school stage needs confirmation on OASIS.",
    };
  }

  return {
    status: "More Details Needed",
    reason: "Your state, category and pre-/post-matric stage fit the group named in the current OASIS notice. The public notice does not show the full class, income or other scheme-specific checks, so confirm those on OASIS.",
  };
}

function yasasviMatch(profile: ScholarshipProfile): Pick<ScholarshipMatch, "status" | "reason"> {
  const category = profile.category;
  const hasKnownNonMatchingCategory = ["General", "SC", "ST", "EWS"].includes(category);
  const unknownCategory = !category || category === "Other" || category === "Prefer not to say";
  const unavailableStates = ["Rajasthan", "Kerala", "Karnataka"];

  if (hasKnownNonMatchingCategory) {
    return {
      status: "Not Eligible",
      reason: "The current NSP listing names OBC, EBC and DNT students. EWS is not treated as EBC by this finder.",
    };
  }

  if (unavailableStates.includes(profile.state)) {
    return {
      status: "More Details Needed",
      reason: "NSP says applicants from this state must wait before applying in the current cycle; check the official listing for updates.",
    };
  }

  if (unknownCategory) {
    return {
      status: "More Details Needed",
      reason: "The scheme is for OBC, EBC and DNT students. This form does not distinguish EBC or DNT certificates, so check the official criteria.",
    };
  }

  return {
    status: "More Details Needed",
    reason: "Your selected OBC category is named in the current school-level scheme. The public listing does not contain its full class, income or school criteria; verify these in the official guideline.",
  };
}

export function findScholarships(profile: ScholarshipProfile): ScholarshipMatch[] {
  const oasisBase = {
    amount: "Not stated in the current official notice; check the scheme rules for the applicable amount.",
    deadline: "Applications for 2026–27 are open; the latest notice does not list a closing date.",
    applicationUrl: oasisUrl,
    sourceUrl: oasisUrl,
  };

  const nspBase = {
    amount: "Not stated in the NSP scheme listing; see the official guideline for award details.",
    deadline: "December 31, 2026 (student application deadline).",
    applicationUrl: nspApplicationUrl,
    sourceUrl: nspSchemesUrl,
  };

  return [
    {
      id: "oasis-pre-matric",
      name: "OASIS Pre-Matric Scholarship (SC / ST / OBC)",
      ...oasisBase,
      eligibility: "The West Bengal OASIS portal lists 2026–27 pre-matric applications for SC, SC Component-II, ST and OBC groups. The current notice does not provide the detailed class, income or document rules.",
      ...oasisMatch(profile, "pre"),
    },
    {
      id: "oasis-post-matric",
      name: "OASIS Post-Matric Scholarship (SC / ST / OBC)",
      ...oasisBase,
      eligibility: "The West Bengal OASIS portal lists 2026–27 post-matric applications for SC, ST and OBC groups. The current notice does not provide the detailed class, income or document rules.",
      ...oasisMatch(profile, "post"),
    },
    {
      id: "pm-yasasvi-school",
      name: "PM YASASVI — Top Class Education in Schools",
      amount: nspBase.amount,
      deadline: nspBase.deadline,
      eligibility: "The 2026–27 NSP listing names OBC, EBC and DNT students and links to the official scheme guideline for detailed class, income and school conditions.",
      applicationUrl: nspApplicationUrl,
      sourceUrl: yasasviGuidelinesUrl,
      ...yasasviMatch(profile),
    },
  ];
}
