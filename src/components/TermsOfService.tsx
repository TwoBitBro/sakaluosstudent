"use client";

export default function TermsOfService({ onBack }: { onBack?: () => void }) {
  return (
    <div className="page-content tool-page privacy-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">OPEN BETA TERMS</div>
          <h1>Terms &amp; Conditions</h1>
          <p>Last updated: December 26, 2026 · Applies to the Student OS website and Android app.</p>
        </div>
        {onBack && (
          <button type="button" className="subtle-button" onClick={onBack}>
            ← Back
          </button>
        )}
      </div>

      <article className="surface privacy-article">
        <section>
          <h2>1. Using Student OS</h2>
          <p>
            Student OS is a study productivity workspace built for students. By accessing or using the
            website (<code>sakaluosstudent.vercel.app</code>) or the Android app, you agree to use it
            responsibly and in accordance with these terms.
          </p>
          <p>
            Student OS is currently in open beta. Core study tools work locally on your device without
            an account, while certain connected features (such as Google Sign-In, Google Drive backup,
            and live Study Duel rooms) require signing in with a valid Google account.
          </p>
        </section>

        <section>
          <h2>2. Your Data &amp; Backups</h2>
          <p>
            Your notes, tasks, timetable, flashcards, and focus history remain yours and are stored
            locally on your device by default. Because clearing browser or app storage removes local
            data, you are encouraged to keep regular backups using the built-in device backup tool or
            optional Google Drive backup.
          </p>
        </section>

        <section>
          <h2>3. AI Study Features &amp; Accuracy</h2>
          <p>
            Sujo, Sujo Live, Voice Dictation, and AI study tools are designed to assist learning—not
            replace textbooks, teachers, or exams. AI-generated answers can occasionally contain
            mistakes; always verify important formulas, facts, and citations independently.
          </p>
          <p>
            You agree not to use AI features for illegal, harmful, abusive, explicit, or deceptive
            purposes, or to attempt to bypass rate limits, security controls, or server quotas.
          </p>
        </section>

        <section>
          <h2>4. Study Duel &amp; Community Conduct</h2>
          <p>
            Live Study Duel rooms, chat messages, and paired questions are intended strictly for
            respectful academic practice between connected students. Harassment, spam, cheating, or
            attempting to tamper with scores or room security may result in access restrictions.
          </p>
        </section>

        <section>
          <h2>5. Availability &amp; Fair Use</h2>
          <p>
            Shared free-tier AI and voice quotas may change or be temporarily rate-limited to keep
            Student OS available for everyone. We may update, pause, or improve features during open
            beta without prior notice.
          </p>
        </section>

        <section>
          <h2>6. Limitation of Liability</h2>
          <p>
            Student OS is provided &ldquo;as is&rdquo; without warranties of any kind. To the fullest
            extent permitted by law, Student OS and its creator are not liable for accidental loss of
            local data, missed deadlines, exam outcomes, or third-party service interruptions.
          </p>
        </section>

        <section>
          <h2>7. Updates &amp; Contact</h2>
          <p>
            We may revise these Terms &amp; Conditions as Student OS evolves. Continued use after
            updates means you accept the revised terms. Questions or feedback can be sent to{" "}
            <code>krishnahridaygps90@gmail.com</code>.
          </p>
        </section>
      </article>
    </div>
  );
}
