"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  findScholarships,
  SCHOLARSHIP_INFORMATION_VERIFIED_ON,
  type ScholarshipProfile,
} from "@/lib/scholarships";

const classOptions = [
  ...Array.from({ length: 10 }, (_, index) => `Class ${index + 1}`),
  "Class 11",
  "Class 12",
  "Undergraduate (UG)",
  "Postgraduate (PG)",
];

const previousExamOptions = [
  "Class 10 Board Examination",
  "Class 12 Board Examination",
  "Previous semester / year examination",
  "Graduation examination",
  "Other applicable examinations",
];

const boardOptions = ["WBBSE", "WBCHSE", "CBSE", "ICSE / ISC", "Other"];

const states = [
  "West Bengal",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

const incomeOptions = [
  "Below ₹1 lakh",
  "₹1–2 lakh",
  "₹2–2.5 lakh",
  "₹2.5–5 lakh",
  "₹5–8 lakh",
  "Above ₹8 lakh",
  "Prefer not to say",
];

const initialProfile: ScholarshipProfile = {
  currentLevel: "",
  previousExam: "",
  currentBoard: "",
  previousBoard: "",
  passingYear: "",
  marksType: "",
  previousMarks: "",
  maxMarks: "",
  stream: "",
  gender: "",
  category: "",
  minority: "",
  disability: "",
  domicileState: "West Bengal",
  annualIncome: "",
  approximateIncome: "",
};

const statusClass = {
  ELIGIBLE: "eligible",
  "LIKELY ELIGIBLE": "likely",
  "MORE INFORMATION NEEDED": "details",
  "NOT ELIGIBLE": "ineligible",
} as const;

const savedKey = "student-os-saved-scholarships";

export default function ScholarshipFinder() {
  const [profile, setProfile] = useState(initialProfile);
  const [results, setResults] = useState<ReturnType<typeof findScholarships> | null>(null);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [bookmarkError, setBookmarkError] = useState("");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const matchTimer = useRef<number | null>(null);
  const currentYear = new Date().getFullYear();
  const passingYears = Array.from({ length: 28 }, (_, index) => currentYear + 1 - index);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(savedKey) || "[]");
        if (Array.isArray(saved)) {
          setSavedIds(saved.filter((id): id is string => typeof id === "string"));
        }
      } catch {
        setBookmarkError("Saved scholarships could not be read in this browser.");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => () => {
    if (matchTimer.current !== null) window.clearTimeout(matchTimer.current);
  }, []);

  function updateProfile<K extends keyof ScholarshipProfile>(
    key: K,
    value: ScholarshipProfile[K],
  ) {
    setProfile((current) => ({ ...current, [key]: value }));
    setFormError("");
  }

  function validateProfile(): string {
    if (!profile.currentLevel) return "Select your current class or education level.";
    if (!profile.previousExam) return "Select your previous qualifying examination.";
    if (!profile.currentBoard) return "Select your current education board.";
    if (!profile.previousBoard) return "Select your previous examination board.";
    if (!profile.passingYear) return "Select the passing year of your previous examination.";
    if (!profile.marksType) return "Select the type of previous exam result.";
    if (!profile.previousMarks) return "Enter your previous exam result.";
    if (!profile.stream) return "Select your current stream.";
    if (!profile.domicileState) return "Select your domicile state.";

    const marks = Number(profile.previousMarks);
    if (!Number.isFinite(marks) || marks < 0) return "Enter a valid previous exam result.";
    if (profile.marksType === "Percentage" && marks > 100) {
      return "Percentage must be between 0 and 100.";
    }
    if (profile.marksType === "CGPA" && marks > 10) {
      return "CGPA must be between 0 and 10.";
    }
    if (profile.marksType === "Marks") {
      const maxMarks = Number(profile.maxMarks);
      if (!Number.isFinite(maxMarks) || maxMarks <= 0) {
        return "Enter the maximum marks for your previous examination.";
      }
      if (marks > maxMarks) return "Marks cannot be higher than the maximum marks.";
    }
    if (profile.approximateIncome) {
      const approximate = Number(profile.approximateIncome);
      if (!Number.isFinite(approximate) || approximate < 0) {
        return "Enter a valid approximate annual family income.";
      }
    }
    return "";
  }

  function findMatches(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = validateProfile();
    if (error) {
      setFormError(error);
      return;
    }

    setFormError("");
    setLoading(true);
    setResults(null);
    matchTimer.current = window.setTimeout(() => {
      setResults(findScholarships(profile));
      setLoading(false);
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    }, 450);
  }

  function toggleSaved(id: string) {
    const next = savedIds.includes(id)
      ? savedIds.filter((savedId) => savedId !== id)
      : [...savedIds, id];
    try {
      localStorage.setItem(savedKey, JSON.stringify(next));
      setSavedIds(next);
      setBookmarkError("");
    } catch {
      setBookmarkError("This browser could not save the scholarship bookmark.");
    }
  }

  function toggleDetails(id: string) {
    setExpandedIds((current) =>
      current.includes(id)
        ? current.filter((expandedId) => expandedId !== id)
        : [...current, id],
    );
  }

  return (
    <div className="page-content tool-page scholarship-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> OFFICIAL SCHOLARSHIP MATCHING</div>
          <h1>Scholarship Finder</h1>
          <p>Share a few details to review government scholarships that may fit.</p>
        </div>
      </div>

      <section className="surface scholarship-privacy" aria-label="Privacy information">
        <span className="scholarship-privacy-icon" aria-hidden="true">✓</span>
        <p><b>Profile stays on this page.</b> Matching is local and no profile answers are sent to an AI provider or scholarship portal. Saved scholarship IDs stay only in this browser; no Aadhaar, password or document upload is needed.</p>
      </section>

      <section className="surface scholarship-form-card">
        <div className="section-head scholarship-section-head">
          <div>
            <div className="section-kicker">YOUR STUDENT DETAILS</div>
            <h2>Find scholarships that fit</h2>
          </div>
          <span className="scholarship-private-label">Private to this page</span>
        </div>

        <form ref={formRef} className="scholarship-form" onSubmit={findMatches}>
          <fieldset className="scholarship-form-section">
            <legend><span>1</span> Academic information</legend>
            <div className="scholarship-form-grid">
              <label>
                Current class / education level
                <select value={profile.currentLevel} onChange={(event) => updateProfile("currentLevel", event.target.value)} required>
                  <option value="">Select current level</option>
                  {classOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                Previous qualifying examination
                <select value={profile.previousExam} onChange={(event) => updateProfile("previousExam", event.target.value)} required>
                  <option value="">Select previous examination</option>
                  {previousExamOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                Current education board
                <select value={profile.currentBoard} onChange={(event) => updateProfile("currentBoard", event.target.value)} required>
                  <option value="">Select current board</option>
                  {boardOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                Previous examination board
                <select value={profile.previousBoard} onChange={(event) => updateProfile("previousBoard", event.target.value)} required>
                  <option value="">Select previous board</option>
                  {boardOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                Passing year
                <select value={profile.passingYear} onChange={(event) => updateProfile("passingYear", event.target.value)} required>
                  <option value="">Select year</option>
                  {passingYears.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </label>
              <label>
                Result type
                <select value={profile.marksType} onChange={(event) => updateProfile("marksType", event.target.value as ScholarshipProfile["marksType"])} required>
                  <option value="">Select result type</option>
                  <option>Percentage</option>
                  <option>CGPA</option>
                  <option>Marks</option>
                </select>
              </label>
              <label>
                Previous exam result
                <span className="scholarship-input-suffix">
                  <input
                    type="number"
                    min="0"
                    max={profile.marksType === "Percentage" ? 100 : profile.marksType === "CGPA" ? 10 : undefined}
                    step="0.01"
                    inputMode="decimal"
                    value={profile.previousMarks}
                    onChange={(event) => updateProfile("previousMarks", event.target.value)}
                    placeholder={profile.marksType === "CGPA" ? "e.g. 8.2" : profile.marksType === "Marks" ? "e.g. 420" : "e.g. 78.5"}
                    required
                  />
                  <span>{profile.marksType === "Percentage" ? "%" : profile.marksType === "CGPA" ? "CGPA" : profile.marksType === "Marks" ? "marks" : ""}</span>
                </span>
              </label>
              {profile.marksType === "Marks" && (
                <label>
                  Maximum marks
                  <input
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={profile.maxMarks}
                    onChange={(event) => updateProfile("maxMarks", event.target.value)}
                    placeholder="e.g. 500"
                    required
                  />
                </label>
              )}
              <label>
                Current stream
                <select value={profile.stream} onChange={(event) => updateProfile("stream", event.target.value)} required>
                  <option value="">Select stream</option>
                  {["Science", "Arts / Humanities", "Commerce", "Vocational", "Other", "Not applicable"].map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className="scholarship-form-section">
            <legend><span>2</span> Personal eligibility</legend>
            <div className="scholarship-form-grid">
              <label>
                Gender <span className="scholarship-optional">(optional)</span>
                <select value={profile.gender} onChange={(event) => updateProfile("gender", event.target.value)}>
                  <option value="">Prefer not to select</option>
                  {["Male", "Female", "Other", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                Category / caste <span className="scholarship-optional">(optional)</span>
                <select value={profile.category} onChange={(event) => updateProfile("category", event.target.value)}>
                  <option value="">Prefer not to select</option>
                  {["General", "SC", "ST", "OBC-A", "OBC-B", "Other", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                Minority status <span className="scholarship-optional">(optional)</span>
                <select value={profile.minority} onChange={(event) => updateProfile("minority", event.target.value)}>
                  <option value="">Prefer not to select</option>
                  {["Yes", "No", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                Disability status <span className="scholarship-optional">(optional)</span>
                <select value={profile.disability} onChange={(event) => updateProfile("disability", event.target.value)}>
                  <option value="">Prefer not to select</option>
                  {["Yes", "No", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                Domicile state
                <select value={profile.domicileState} onChange={(event) => updateProfile("domicileState", event.target.value)} required>
                  {states.map((state) => <option key={state}>{state}</option>)}
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className="scholarship-form-section">
            <legend><span>3</span> Financial information</legend>
            <div className="scholarship-form-grid">
              <label>
                Annual family income <span className="scholarship-optional">(optional)</span>
                <select value={profile.annualIncome} onChange={(event) => updateProfile("annualIncome", event.target.value)}>
                  <option value="">Select income band</option>
                  {incomeOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                Approximate annual income <span className="scholarship-optional">(optional)</span>
                <span className="scholarship-input-suffix">
                  <span aria-hidden="true">₹</span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    inputMode="numeric"
                    value={profile.approximateIncome}
                    onChange={(event) => updateProfile("approximateIncome", event.target.value)}
                    placeholder="Approximate amount"
                    aria-label="Approximate annual family income in rupees"
                  />
                </span>
              </label>
            </div>
          </fieldset>

          {formError && <p className="scholarship-form-error" role="alert">{formError}</p>}
          {bookmarkError && <p className="scholarship-form-error" role="alert">{bookmarkError}</p>}
          <button type="submit" className="primary-btn scholarship-submit" disabled={loading}>
            {loading ? <><span className="scholarship-spinner" aria-hidden="true" /> Matching scholarships…</> : <>Find My Scholarships <span aria-hidden="true">→</span></>}
          </button>
        </form>
      </section>

      {loading && (
        <div className="scholarship-loading" role="status" aria-live="polite">
          <span className="scholarship-spinner" aria-hidden="true" />
          <span>Checking structured official eligibility rules…</span>
        </div>
      )}

      {results && (
        <section className="scholarship-results" ref={resultsRef} aria-labelledby="scholarship-results-title">
          <div className="scholarship-results-heading">
            <div>
              <div className="section-kicker">YOUR RESULTS</div>
              <h2 id="scholarship-results-title">Scholarships to review</h2>
              <p>Clear screening statuses, not approval. Confirm the latest official notice before applying.</p>
            </div>
            <div className="scholarship-results-actions">
              <span className="scholarship-result-count">{results.length} schemes checked</span>
              <button type="button" className="subtle-button" onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>Edit information</button>
            </div>
          </div>

          {results.length === 0 ? (
            <section className="surface scholarship-empty">
              <h3>No scholarships matched this profile</h3>
              <p>Edit your information or check the official portals for schemes not included in this lightweight finder.</p>
            </section>
          ) : (
            <div className="scholarship-results-list">
              {results.map((result) => {
                const expanded = expandedIds.includes(result.id);
                const saved = savedIds.includes(result.id);
                return (
                  <article className="surface scholarship-card" key={result.id}>
                    <div className="scholarship-card-top">
                      <div>
                        <span className="scholarship-government-tag">{result.provider.toUpperCase()}</span>
                        <h3>{result.name}</h3>
                      </div>
                      <span className={`scholarship-status ${statusClass[result.status]}`}>{result.status}</span>
                    </div>
                    <div className="scholarship-card-facts">
                      <div><span>Scholarship amount</span><b>{result.amount}</b></div>
                      <div><span>Application deadline</span><b>{result.deadline}</b></div>
                    </div>
                    <div className="scholarship-match-reason">
                      <b>Why am I eligible?</b>
                      <p>{result.whyEligible || result.reason}</p>
                    </div>
                    {result.missingRequirements.length > 0 && (
                      <div className="scholarship-missing">
                        <b>More information needed</b>
                        <ul>{result.missingRequirements.map((item) => <li key={item}>{item}</li>)}</ul>
                      </div>
                    )}
                    <div className="scholarship-card-actions">
                      <button type="button" className="subtle-button" aria-expanded={expanded} onClick={() => toggleDetails(result.id)}>
                        {expanded ? "Hide details" : "View Details"}
                      </button>
                      <button type="button" className={`subtle-button scholarship-save ${saved ? "saved" : ""}`} onClick={() => toggleSaved(result.id)}>
                        {saved ? "Saved ✓" : "Save Scholarship"}
                      </button>
                    </div>
                    {expanded && (
                      <div className="scholarship-details">
                        <b>Eligibility explanation</b>
                        <p>{result.reason}</p>
                        <b>Mandatory conditions</b>
                        <ul>{result.mandatoryConditions.map((item) => <li key={item}>{item}</li>)}</ul>
                        <b>Required documents — verify current checklist</b>
                        <ul>{result.documents.map((item) => <li key={item}>{item}</li>)}</ul>
                        <b>Fresh / renewal</b>
                        <p>{result.freshRenewal}</p>
                        <div className="scholarship-rule-grid">
                          <div><b>Eligible levels</b><p>{result.eligibilityRules.eligibleLevels.join(", ")}</p></div>
                          <div><b>Minimum marks</b><p>{result.eligibilityRules.minimumMarks}</p></div>
                          <div><b>Income restriction</b><p>{result.eligibilityRules.incomeRestriction}</p></div>
                          <div><b>Eligible states</b><p>{result.eligibilityRules.eligibleStates.join(", ")}</p></div>
                          <div><b>Category restrictions</b><p>{result.eligibilityRules.categoryRestrictions.join(", ")}</p></div>
                          <div><b>Gender restrictions</b><p>{result.eligibilityRules.genderRestrictions.join(", ")}</p></div>
                          <div><b>Eligible boards</b><p>{result.eligibilityRules.eligibleBoards.join(", ")}</p></div>
                          <div><b>Application dates</b><p>{result.eligibilityRules.applicationOpening} Closing: {result.eligibilityRules.applicationClosing}</p></div>
                        </div>
                        <b>Official source details</b>
                        <p>{result.details}</p>
                        <p className="scholarship-verification">{result.verificationNote}</p>
                      </div>
                    )}
                    <div className="scholarship-card-footer">
                      <span>Information last verified {result.lastVerified || SCHOLARSHIP_INFORMATION_VERIFIED_ON}</span>
                      <div>
                        <a href={result.sourceUrl} target="_blank" rel="noopener noreferrer">Official details ↗</a>
                        <a className="scholarship-apply-link" href={result.applicationUrl} target="_blank" rel="noopener noreferrer">Official apply link ↗</a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <p className="scholarship-results-note">This lightweight finder uses structured eligibility summaries, not AI-generated rules. Official portal notices remain the final authority. Outdated or unverified deadlines are clearly marked.</p>
        </section>
      )}
    </div>
  );
}
