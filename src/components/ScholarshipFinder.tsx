"use client";

import { type FormEvent, useRef, useState } from "react";
import {
  findScholarships,
  SCHOLARSHIP_INFORMATION_VERIFIED_ON,
  type ScholarshipProfile,
} from "@/lib/scholarships";

const classOptions = [
  ...Array.from({ length: 10 }, (_, index) => `Class ${index + 1}`),
  "Class 11 (HS)",
  "Class 12 (HS)",
  "Other",
];

const previousClassOptions = [
  ...Array.from({ length: 10 }, (_, index) => `Class ${index + 1}`),
  "Class 11 (HS)",
  "Class 12 (HS)",
];

const states = [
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
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

const initialProfile: ScholarshipProfile = {
  currentClass: "",
  previousExamClass: "",
  board: "",
  passingYear: "",
  percentage: "",
  gender: "",
  category: "",
  annualIncome: "",
  state: "West Bengal",
};

const statusClass = {
  "Likely Eligible": "likely",
  "More Details Needed": "details",
  "Not Eligible": "ineligible",
} as const;

export default function ScholarshipFinder() {
  const [profile, setProfile] = useState(initialProfile);
  const [results, setResults] = useState<ReturnType<typeof findScholarships> | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const currentYear = new Date().getFullYear();
  const passingYears = Array.from({ length: 21 }, (_, index) => currentYear - index);

  function updateProfile<K extends keyof ScholarshipProfile>(key: K, value: ScholarshipProfile[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
    setResults(null);
  }

  function findMatches(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const percentage = Number(profile.percentage);
    if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) return;
    setResults(findScholarships(profile));
    window.setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }

  return (
    <div className="page-content tool-page scholarship-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> OFFICIAL SCHOLARSHIP MATCHING</div>
          <h1>Scholarship Finder</h1>
          <p>Share a few details to find government scholarships worth checking.</p>
        </div>
      </div>

      <section className="surface scholarship-privacy" aria-label="Privacy information">
        <span className="scholarship-privacy-icon" aria-hidden="true">✓</span>
        <p><b>Your profile stays private.</b> Matching happens in this page only. Your answers are not saved or sent to Student OS or scholarship portals, and no documents or ID numbers are needed.</p>
      </section>

      <section className="surface scholarship-form-card">
        <div className="section-head scholarship-section-head">
          <div>
            <div className="section-kicker">YOUR STUDENT DETAILS</div>
            <h2>Tell us about your studies</h2>
          </div>
          <span className="scholarship-private-label">Private to this page</span>
        </div>

        <form className="scholarship-form" onSubmit={findMatches}>
          <div className="scholarship-form-grid">
            <label>
              Current class
              <select value={profile.currentClass} onChange={(event) => updateProfile("currentClass", event.target.value)} required>
                <option value="">Select current class</option>
                {classOptions.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            <label>
              Previous exam class
              <select value={profile.previousExamClass} onChange={(event) => updateProfile("previousExamClass", event.target.value)} required>
                <option value="">Select previous class</option>
                {previousClassOptions.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            <label>
              Education board
              <select value={profile.board} onChange={(event) => updateProfile("board", event.target.value)} required>
                <option value="">Select board</option>
                {["WBBSE", "WBCHSE", "CBSE", "ICSE/CISCE", "Other"].map((option) => <option key={option}>{option}</option>)}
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
              Previous exam percentage
              <span className="scholarship-input-suffix">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  inputMode="decimal"
                  value={profile.percentage}
                  onChange={(event) => updateProfile("percentage", event.target.value)}
                  placeholder="e.g. 78.5"
                  required
                />
                <span>%</span>
              </span>
            </label>
            <label>
              Gender
              <select value={profile.gender} onChange={(event) => updateProfile("gender", event.target.value)} required>
                <option value="">Select gender</option>
                {["Male", "Female", "Other", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
            <label>
              Category / caste <span className="scholarship-optional">(optional)</span>
              <select value={profile.category} onChange={(event) => updateProfile("category", event.target.value)}>
                <option value="">Prefer not to select</option>
                {["General", "SC", "ST", "OBC-A", "OBC-B", "EWS", "Other", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
            <label>
              Annual family income <span className="scholarship-optional">(optional)</span>
              <span className="scholarship-input-suffix">
                <span aria-hidden="true">₹</span>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  inputMode="numeric"
                  value={profile.annualIncome}
                  onChange={(event) => updateProfile("annualIncome", event.target.value)}
                  placeholder="Approximate amount"
                  aria-label="Approximate annual family income in rupees"
                />
              </span>
            </label>
            <label>
              State
              <select value={profile.state} onChange={(event) => updateProfile("state", event.target.value)} required>
                {states.map((state) => <option key={state}>{state}</option>)}
              </select>
            </label>
          </div>

          <p className="scholarship-form-note">The public notices we checked do not give enough detail to use your board, marks, passing year, gender or income for a final eligibility decision. We show where official rules still need checking instead of guessing.</p>
          <button type="submit" className="primary-btn scholarship-submit">Find My Scholarships <span aria-hidden="true">→</span></button>
        </form>
      </section>

      {results && (
        <section className="scholarship-results" ref={resultsRef} aria-labelledby="scholarship-results-title">
          <div className="scholarship-results-heading">
            <div>
              <div className="section-kicker">YOUR RESULTS</div>
              <h2 id="scholarship-results-title">Scholarships to review</h2>
              <p>These are screening suggestions, not approval. Confirm all details with the official portal before applying.</p>
            </div>
            <span className="scholarship-result-count">{results.length} official schemes checked</span>
          </div>
          <div className="scholarship-results-list">
            {results.map((result) => (
              <article className="surface scholarship-card" key={result.id}>
                <div className="scholarship-card-top">
                  <div>
                    <span className="scholarship-government-tag">GOVERNMENT SCHOLARSHIP</span>
                    <h3>{result.name}</h3>
                  </div>
                  <span className={`scholarship-status ${statusClass[result.status]}`}>{result.status}</span>
                </div>
                <div className="scholarship-card-facts">
                  <div><span>Scholarship amount</span><b>{result.amount}</b></div>
                  <div><span>Application deadline</span><b>{result.deadline}</b></div>
                </div>
                <div className="scholarship-card-detail">
                  <b>Eligibility</b>
                  <p>{result.eligibility}</p>
                </div>
                <div className="scholarship-match-reason">
                  <b>Why this result</b>
                  <p>{result.reason}</p>
                </div>
                <div className="scholarship-card-footer">
                  <span>Information last verified {SCHOLARSHIP_INFORMATION_VERIFIED_ON}</span>
                  <div>
                    <a href={result.sourceUrl} target="_blank" rel="noopener noreferrer">Official details ↗</a>
                    <a className="scholarship-apply-link" href={result.applicationUrl} target="_blank" rel="noopener noreferrer">Open application portal ↗</a>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <p className="scholarship-results-note">Only schemes listed on official government portals are shown in this snapshot. Scholarship amounts and deadlines may change; verify the latest notice before applying. Likely eligibility is not official approval.</p>
        </section>
      )}
    </div>
  );
}
