"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  findScholarships,
  getPreviousExamOptions,
  previousExamNeedsBoard,
  type ScholarshipProfile,
} from "@/lib/scholarships";

const classOptions = [
  ...Array.from({ length: 10 }, (_, index) => `Class ${index + 1}`),
  "Class 11",
  "Class 12",
  "Undergraduate (UG)",
  "Postgraduate (PG)",
];

const boardOptions = ["WBBSE", "WBCHSE", "CBSE", "ICSE / ISC", "Other"];
const streamOptions = [
  "Science",
  "Arts / Humanities",
  "Commerce",
  "Vocational",
  "Other",
  "Not applicable",
];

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
  previousMarks: "",
  stream: "",
  gender: "",
  category: "",
  minority: "",
  domicileState: "West Bengal",
  annualIncome: "",
  approximateIncome: "",
};

const statusClass = {
  Eligible: "eligible",
  "Likely Eligible": "likely",
  "More Information Needed": "details",
  "Not Eligible": "ineligible",
} as const;

const savedKey = "student-os-saved-scholarships";

function streamApplies(level: string): boolean {
  return [
    "Class 11",
    "Class 12",
    "Undergraduate (UG)",
    "Postgraduate (PG)",
  ].includes(level);
}

export default function ScholarshipFinder() {
  const [profile, setProfile] = useState(initialProfile);
  const [results, setResults] = useState<ReturnType<typeof findScholarships> | null>(null);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [bookmarkError, setBookmarkError] = useState("");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const matchTimer = useRef<number | null>(null);
  const currentYear = new Date().getFullYear();
  const passingYears = Array.from({ length: 28 }, (_, index) => currentYear + 1 - index);
  const previousExamOptions = getPreviousExamOptions(profile.currentLevel);
  const showPreviousBoard = previousExamNeedsBoard(profile.previousExam);
  const showStream = streamApplies(profile.currentLevel);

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

  function updateCurrentLevel(level: string) {
    setProfile((current) => ({
      ...current,
      currentLevel: level,
      previousExam: "",
      previousBoard: "",
      stream: "",
    }));
    setFormError("");
  }

  function updatePreviousExam(exam: string) {
    setProfile((current) => ({
      ...current,
      previousExam: exam,
      previousBoard: "",
    }));
    setFormError("");
  }

  function validateProfile(): string {
    if (!profile.currentLevel) return "Select your current class or education level.";
    if (!profile.previousExam) return "Select your previous qualifying examination.";
    if (!profile.currentBoard) return "Select your current education board.";
    if (showPreviousBoard && !profile.previousBoard) {
      return "Select the board for your previous examination.";
    }

    if (profile.previousMarks) {
      const marks = Number(profile.previousMarks);
      if (!Number.isFinite(marks) || marks < 0 || marks > 100) {
        return "Previous exam percentage must be between 0 and 100.";
      }
    }
    if (profile.approximateIncome) {
      const income = Number(profile.approximateIncome);
      if (!Number.isFinite(income) || income < 0) {
        return "Enter a valid approximate annual family income.";
      }
    }
    if (!profile.domicileState) return "Select your domicile state.";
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
    }, 350);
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

  function updateMinority(value: string) {
    const next = { ...profile, minority: value };
    setProfile(next);
    setResults(findScholarships(next));
  }

  return (
    <div className="page-content tool-page scholarship-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> OFFICIAL SCHOLARSHIP MATCHING</div>
          <h1>Scholarship Finder</h1>
          <p>Enter the essentials to review scholarships for your current level.</p>
        </div>
      </div>

      <section className="surface scholarship-privacy" aria-label="Privacy information">
        <span className="scholarship-privacy-icon" aria-hidden="true">✓</span>
        <p><b>Private to this page.</b> Matching is local. Your answers are not sent to an AI provider or scholarship portal. Saved IDs stay in this browser.</p>
      </section>

      <section className="surface scholarship-form-card">
        <form ref={formRef} className="scholarship-form" onSubmit={findMatches}>
          <div className="scholarship-form-grid">
            <label>
              Current class / education level
              <select value={profile.currentLevel} onChange={(event) => updateCurrentLevel(event.target.value)} required>
                <option value="">Select current level</option>
                {classOptions.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            <label>
              Previous qualifying examination
              <select value={profile.previousExam} onChange={(event) => updatePreviousExam(event.target.value)} required disabled={!profile.currentLevel}>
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

            {showPreviousBoard && (
              <label>
                Previous exam board
                <select value={profile.previousBoard} onChange={(event) => updateProfile("previousBoard", event.target.value)} required>
                  <option value="">Select previous board</option>
                  {boardOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            )}

            {profile.previousExam !== "Not applicable / starting level" && (
              <>
                <label>
                  Passing year <span className="scholarship-optional">(optional)</span>
                  <select value={profile.passingYear} onChange={(event) => updateProfile("passingYear", event.target.value)}>
                    <option value="">Select year</option>
                    {passingYears.map((year) => <option key={year} value={year}>{year}</option>)}
                  </select>
                </label>
                <label>
                  Previous exam percentage <span className="scholarship-optional">(optional)</span>
                  <span className="scholarship-input-suffix">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      inputMode="decimal"
                      value={profile.previousMarks}
                      onChange={(event) => updateProfile("previousMarks", event.target.value)}
                      placeholder="e.g. 78.5"
                    />
                    <span>%</span>
                  </span>
                </label>
              </>
            )}

            {showStream && (
              <label>
                Current stream <span className="scholarship-optional">(optional)</span>
                <select value={profile.stream} onChange={(event) => updateProfile("stream", event.target.value)}>
                  <option value="">Select stream</option>
                  {streamOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            )}

            <label>
              Category / caste <span className="scholarship-optional">(optional)</span>
              <select value={profile.category} onChange={(event) => updateProfile("category", event.target.value)}>
                <option value="">Prefer not to select</option>
                {["General", "SC", "ST", "OBC-A", "OBC-B", "Other", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            <label>
              Gender <span className="scholarship-optional">(optional)</span>
              <select value={profile.gender} onChange={(event) => updateProfile("gender", event.target.value)}>
                <option value="">Prefer not to select</option>
                {["Male", "Female", "Other", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            <label>
              Annual family income <span className="scholarship-optional">(optional)</span>
              <select value={profile.annualIncome} onChange={(event) => updateProfile("annualIncome", event.target.value)}>
                <option value="">Select income band</option>
                {incomeOptions.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            <label>
              Approximate income <span className="scholarship-optional">(optional)</span>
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
                />
              </span>
            </label>

            <label>
              Domicile state
              <select value={profile.domicileState} onChange={(event) => updateProfile("domicileState", event.target.value)} required>
                {states.map((state) => <option key={state}>{state}</option>)}
              </select>
            </label>
          </div>

          {formError && <p className="scholarship-form-error" role="alert">{formError}</p>}
          {bookmarkError && <p className="scholarship-form-error" role="alert">{bookmarkError}</p>}
          <button type="submit" className="primary-btn scholarship-submit" disabled={loading}>
            {loading ? <><span className="scholarship-spinner" aria-hidden="true" /> Matching…</> : <>Find My Scholarships <span aria-hidden="true">→</span></>}
          </button>
        </form>
      </section>

      {loading && (
        <div className="scholarship-loading" role="status">
          <span className="scholarship-spinner" aria-hidden="true" />
          Checking applicable scholarship rules…
        </div>
      )}

      {results && (
        <section className="scholarship-results" ref={resultsRef} aria-labelledby="scholarship-results-title">
          <div className="scholarship-results-heading">
            <div>
              <div className="section-kicker">YOUR RESULTS</div>
              <h2 id="scholarship-results-title">Scholarships for your level</h2>
              <p>Results are screening suggestions. Confirm the latest official notice before applying.</p>
            </div>
            <button type="button" className="subtle-button" onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>Edit information</button>
          </div>

          {results.length === 0 ? (
            <section className="surface scholarship-empty">
              <h3>No suitable scholarship found</h3>
              <p>No verified programme in this lightweight finder applies to the selected level. Check the official portals for other programmes.</p>
            </section>
          ) : (
            <div className="scholarship-results-list">
              {results.map((result) => {
                const saved = savedIds.includes(result.id);
                const asksMinority =
                  result.id === "aikyashree" &&
                  result.missingRequirements.includes("Minority status");
                return (
                  <article className="surface scholarship-card" key={result.id}>
                    <div className="scholarship-card-top">
                      <div>
                        <span className="scholarship-government-tag">{result.provider}</span>
                        <h3>{result.name}</h3>
                      </div>
                      <span className={`scholarship-status ${statusClass[result.status]}`}>{result.status}</span>
                    </div>
                    <p className="scholarship-reason">{result.reason}</p>
                    {result.missingRequirements.length > 0 && (
                      <div className="scholarship-missing">
                        <b>Important missing requirements</b>
                        <ul>{result.missingRequirements.map((item) => <li key={item}>{item}</li>)}</ul>
                      </div>
                    )}
                    {asksMinority && (
                      <label className="scholarship-context-field">
                        Minority status
                        <select value={profile.minority} onChange={(event) => updateMinority(event.target.value)}>
                          <option value="">Select status</option>
                          <option>Yes</option>
                          <option>No</option>
                          <option>Prefer not to say</option>
                        </select>
                      </label>
                    )}
                    <div className="scholarship-card-facts">
                      <div><span>Application deadline</span><b>{result.deadline}</b></div>
                      <div><span>Information verified</span><b>{result.lastVerified}</b></div>
                    </div>
                    <div className="scholarship-card-footer">
                      <a href={result.sourceUrl} target="_blank" rel="noopener noreferrer">Official details ↗</a>
                      <a className="scholarship-apply-link" href={result.applicationUrl} target="_blank" rel="noopener noreferrer">Official application link ↗</a>
                      <button type="button" className={`subtle-button scholarship-save ${saved ? "saved" : ""}`} onClick={() => toggleSaved(result.id)}>
                        {saved ? "Saved ✓" : "Save Scholarship"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <p className="scholarship-results-note">Official portal rules remain the final authority. A verification requirement is shown when the current guideline cannot be confirmed.</p>
        </section>
      )}
    </div>
  );
}
