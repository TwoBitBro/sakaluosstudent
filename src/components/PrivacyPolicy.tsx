"use client";

export default function PrivacyPolicy({ onBack }: { onBack?: () => void }) {
  return (
    <div className="page-content tool-page privacy-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">TRANSPARENCY &amp; SAFETY</div>
          <h1>Privacy Policy</h1>
          <p>Last updated: December 23, 2026 · Applies to the Student OS website and Android APK.</p>
        </div>
        {onBack && (
          <button type="button" className="subtle-button" onClick={onBack}>
            ← Back
          </button>
        )}
      </div>

      <article className="surface privacy-article">
        <section>
          <h2>1. Local-First by Design</h2>
          <p>
            Student OS is built around your privacy. Your personal study materials—including tasks, notes,
            timetable sessions, flashcards, vocabulary lists, mistake notebook entries, syllabus progress,
            focus history, and Sujo chat conversations—are stored locally on your device using IndexedDB and
            browser/app storage.
          </p>
          <p>
            Website browser storage and Android app storage are separate environments. Data does not move
            between them automatically unless you export a backup or restore one yourself.
          </p>
          <p>
            Your chosen username is stored locally on this device. It is not a login, is not guaranteed to be
            unique, and does not sync to another device.
          </p>
        </section>

        <section>
          <h2>2. AI Features &amp; Sujo Assistant</h2>
          <p>
            When you submit a prompt, question, or optional attachment (PDF or image up to 15 MB) to Sujo or
            any AI study tool (Tutor, Summarizer, Question Generator, Ask My Notes, Doubt Solver, Exam Mode,
            Revision Centre, or AI Timetable Generator), that content is forwarded securely through Student OS&apos;s
            server endpoint (<code>/api/ai</code>) to the configured AI provider (such as Google Gemini or
            OpenRouter) solely to generate your response. Provider processing is subject to that provider&apos;s
            privacy and retention terms.
          </p>
          <ul>
            <li>Student OS does <strong>not</strong> permanently store your uploaded files or prompts on its server.</li>
            <li>Server-side API keys are never exposed to the website or Android APK bundle.</li>
            <li>Only anonymous request usage counts are tracked to enforce shared daily/monthly safety quotas.</li>
            <li>Do not upload passwords, financial records, government IDs, or sensitive personal data into AI prompts.</li>
          </ul>
        </section>

        <section>
          <h2>3. Device Backups</h2>
          <p>
            Backups are created only when you choose to export them or select a device folder. Student OS does not
            automatically sync your backup to a cloud account.
          </p>
          <ul>
            <li>Android saves to a folder you select using the Android system folder picker.</li>
            <li>Browsers may save a download or, where supported, write to a folder you explicitly grant access to.</li>
            <li>Backup archives include locally stored study data and imported files, but exclude API keys and credentials.</li>
          </ul>
        </section>

        <section>
          <h2>4. Android APK Permissions</h2>
          <p>
            The Android app includes the permissions needed for these features. Special access is requested only
            when you choose to enable the matching feature:
          </p>
          <ul>
            <li><strong>Do Not Disturb (<code>ACCESS_NOTIFICATION_POLICY</code>):</strong> silences notifications during active focus sessions and restores your previous setting when a session pauses or ends.</li>
            <li><strong>Exact Alarms (<code>SCHEDULE_EXACT_ALARM</code>):</strong> ensures focus sessions end accurately on time.</li>
            <li><strong>App blocking:</strong> not included in this Android release. The app does not request Accessibility access or query installed apps.</li>
            <li><strong>Internet:</strong> used for AI study requests and checking updates.</li>
          </ul>
        </section>

        <section>
          <h2>5. Study Duel &amp; Direct Chat</h2>
          <p>
            Study Duel connects two students using an invite code you choose to share directly. The encoded token
            contains only your display name, room ID, and summary study counts (focus minutes, completed tasks,
            and flashcards reviewed) to calculate XP. No personal notes, files, or emails are included.
          </p>
          <p>
            Optional direct chat uses an encrypted WebRTC data channel and is not stored or relayed by Student OS.
            Connection offer and answer codes contain network connection details; share them only with the intended
            study partner. A public STUN service may be used to discover network addresses during connection setup.
          </p>
        </section>

        <section>
          <h2>6. Voice Input &amp; Speech Playback</h2>
          <p>
            When you use voice input or spoken replies, audio recognition and text-to-speech are handled by your
            browser or device&apos;s built-in speech services. On Android, voice input opens the device&apos;s speech
            recognition interface. Student OS does not record or store raw voice audio files on its server.
          </p>
        </section>

        <section>
          <h2>7. No Ads, No Data Selling &amp; Full Control</h2>
          <p>
            Student OS has no subscription paywall, displays no advertising trackers, and does not sell personal
            information. You can export a backup, restore a backup, or permanently erase all local study data at
            any time from <strong>Profile and Settings → Clear this device</strong>.
          </p>
        </section>

        <section>
          <h2>8. Contact &amp; Updates</h2>
          <p>
            This policy may be updated as new features or integrations are added. Check this page inside Student OS
            for the latest version. Because Student OS stores personal study content locally, you remain in direct
            control of your data on your device and any backups you save.
          </p>
        </section>
      </article>
    </div>
  );
}
