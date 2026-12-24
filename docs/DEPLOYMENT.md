# Deploying Student OS

Student OS uses server-side Next.js route handlers for AI calls. Tasks and study materials are local to the visitor's browser; no login is needed.

## Database

Production AI request accounting uses Supabase Postgres. Create a Supabase project, then run `supabase/migrations/0001_student_os.sql` followed by `supabase/migrations/0002_runtime_auth.sql` in the SQL Editor. These migrations create the app's AI accounting tables; user sign-in and signup use Supabase Auth directly.

Copy the Supabase **Transaction pooler** connection string into Vercel as the server-only `DATABASE_URL`. Do not expose it through a `NEXT_PUBLIC_` variable or commit it.

## Signup email delivery

The login page uses Supabase Auth email/password signup and asks users to verify with a 6-digit code. Connecting the Supabase project and setting the public URL/key does not configure email delivery. In the Supabase Dashboard:

1. Under **Authentication → SMTP Settings**, configure a working custom SMTP provider and a verified sender address. Supabase's default email service is restricted and rate-limited; it is not intended for general production signup delivery.
2. Under **Authentication → URL Configuration**, set the production **Site URL** and add the site's `/auth/callback` URL to **Redirect URLs**. Add the local development callback URL separately when testing locally.
3. Under **Authentication → Email Templates → Confirm signup**, make sure the template includes `{{ .Token }}` so the email contains the 6-digit code expected by the app.

The app constructs the redirect from the browser's current origin, so each origin used for signup must be allowed in Supabase. SMTP credentials belong only in Supabase's SMTP settings, not in `NEXT_PUBLIC_` environment variables.

## AI provider

Configure at least one server-side provider key in Vercel:

- `GEMINI_API_KEY`, optionally `GEMINI_MODEL`
- `OPENROUTER_API_KEY`, optionally `OPENROUTER_MODEL`

Sujo always uses Grok through the server-side OpenRouter connection. Set `OPENROUTER_API_KEY` and optionally `SUJO_GROK_MODEL` (defaults to `x-ai/grok-4.7`). Other AI features keep their existing provider selection and Gemini configuration.

Visitors can use the configured provider and share these server-side allowances:

- `MAX_DAILY_AI_REQUESTS` (default 100)
- `MAX_MONTHLY_AI_REQUESTS` (default 400)
- `MAX_DAILY_GEMINI_REQUESTS` (default 100)
- `MAX_DAILY_OPENROUTER_REQUESTS` (default 45)
- `MAX_GLOBAL_DAILY_AI_REQUESTS` (default 500)
- `AI_DISABLED` (`true` pauses AI)

These are request limits, not currency spend limits. Set provider-side budgets and rate limits as well. If no provider key is configured, the rest of the study workspace remains available and AI generation reports that no provider is configured.

## Vercel

1. Import the GitHub repository into Vercel and select the repository root. Private repositories work when the Vercel GitHub App has access to that repository; the deployed website remains publicly accessible unless deployment protection is configured separately.
2. Set `DATABASE_URL`, the desired AI provider key(s), and request caps as production environment variables.
3. Keep the Vercel Next.js framework and build command from `vercel.json` (`pnpm build`); do not override the output directory. Vercel deploys the dynamic `/api/ai` Route Handler with the website.
4. Deploy the latest `main` commit.
5. Visit the assigned HTTPS URL and confirm the dashboard and local task/note workflow work.
6. Verify the API preflight from the website and the locally bundled Android origin before testing an AI request:

   ```sh
   curl -i -X OPTIONS https://sakaluosstudent.vercel.app/api/ai \
     -H "Origin: https://localhost" \
     -H "Access-Control-Request-Method: POST" \
     -H "Access-Control-Request-Headers: content-type"
   ```

   The response should be `204` and include `Access-Control-Allow-Origin: https://localhost`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`, `Vary: Origin`, and `Cross-Origin-Resource-Policy: cross-origin`. Repeat with `Origin: https://sakaluosstudent.vercel.app`. An unlisted origin must not receive `Access-Control-Allow-Origin`.

The API dynamically allows only `https://sakaluosstudent.vercel.app` and Capacitor Android's configured local origin, `https://localhost`. Keep CORS changes in the API handler rather than adding a wildcard or exposing provider keys. The root Capacitor config explicitly sets the Android scheme to HTTPS; run Capacitor sync after changing that config so the native project's generated config reflects it.

The Android package uses a separate `pnpm build:static` export in `out/`, with `NEXT_PUBLIC_API_BASE_URL` defaulting to the Vercel API origin. Do not use that static export as Vercel's Next.js output directory; the Vercel website build needs the Next.js server output for its dynamic API route.

## Android (Capacitor)

The Android project loads the static frontend bundled in the APK. Keep `webDir: "out"` and `androidScheme: "https"` in the root `capacitor.config.ts`; do not set `server.url` for production builds. After building the static frontend, Capacitor sync copies it into `android/app/src/main/assets/public` and regenerates the Android Capacitor config:

```sh
pnpm build:static
pnpm exec cap sync android
```

With a compatible JDK and Android SDK installed, build a debug APK from the repository root:

```powershell
cd android
.\gradlew.bat assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. AI requests use the production API base URL configured by `scripts/static-build.mjs`; provider keys and the Supabase connection string remain server-side.

### Private release signing

The debug APK is for development only. Do not distribute it: it is debuggable and signed with Android's shared debug certificate. A release APK must use the dedicated Student OS release key and keep the same application ID, `app.vercel.sakaluosstudent`.

Create a PKCS#12 keystore outside the repository, for example at `%LOCALAPPDATA%\StudentOS\signing\student-os-release.p12`, using a stable alias of `student-os-release`:

```powershell
$signingDirectory = Join-Path $env:LOCALAPPDATA 'StudentOS\signing'
New-Item -ItemType Directory -Force $signingDirectory | Out-Null
keytool -genkeypair -v `
  -keystore (Join-Path $signingDirectory 'student-os-release.p12') `
  -storetype PKCS12 -keyalg RSA -keysize 3072 -validity 10000 `
  -alias student-os-release
```

`keytool` prompts locally for the keystore password; do not put passwords in command arguments, source files, or chat. Use a unique strong password, and press Enter at the key-password prompt to use the same password for this PKCS#12 key. The certificate identity fields are metadata; do not enter personal information unless you intend to publish it.

Store the signing settings outside the repository in `%USERPROFILE%\.gradle\gradle.properties` (or use the equivalent local environment variables). Do not put credentials in the tracked `android\gradle.properties`:

```properties
studentOsReleaseStoreFile=C:/Users/<your-user>/AppData/Local/StudentOS/signing/student-os-release.p12
studentOsReleaseStorePassword=<your-local-secret>
studentOsReleaseKeyPassword=<same-local-secret>
studentOsReleaseKeyAlias=student-os-release
```

Treat this Gradle properties file as a local secret: restrict access to your Windows account and do not sync it to a shared folder. Alternatively, set `STUDENT_OS_RELEASE_STORE_FILE`, `STUDENT_OS_RELEASE_STORE_PASSWORD`, `STUDENT_OS_RELEASE_KEY_PASSWORD`, and `STUDENT_OS_RELEASE_KEY_ALIAS` in the local build environment. The build reads these local values without printing them and fails rather than producing a release artifact when signing is not configured.

Back up the `.p12` file to an offline removable drive or volume encrypted with BitLocker. Keep the password in a separate secure location; do not put it beside the keystore. Test that the backup can be read before relying on it. Losing the key prevents future in-place updates under the same application ID.

After configuring the key, build and verify a release APK:

```powershell
pnpm build:static
pnpm exec cap sync android
Set-Location android
.\gradlew.bat assembleRelease
$buildTools = Get-ChildItem "$env:ANDROID_HOME\build-tools" -Directory |
  Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
$apk = 'app\build\outputs\apk\release\app-release.apk'
& "$($buildTools.FullName)\aapt.exe" dump badging $apk |
  Select-String 'package:|application-debuggable'
& "$($buildTools.FullName)\apksigner.bat" verify --verbose --print-certs `
  $apk
```

Confirm the reported certificate SHA-256 fingerprint is the expected one and that the package ID is still `app.vercel.sakaluosstudent`. Run the local malware scan and manifest/permission checks on that exact release APK before sharing it. Do not upload the APK to a third-party scanner without explicit approval. A new release key will not update an installed debug-signed APK; do not uninstall or install over the existing app without first protecting its local data and obtaining the user's approval.

The app's built-in browser storage is specific to the current browser and device. Settings creates a versioned ZIP backup containing local study records, imported file blobs, user preferences, and Android focus preferences where available. Backup archives exclude credential-like fields, are validated before restore, and a safety copy is saved locally before existing data is replaced. Automatic backups are not enabled.

On Android, the backup folder is selected with the native Storage Access Framework folder picker. Student OS persists the granted URI access and writes/verifies backups in that folder without broad storage permissions. The Android file picker also supports restoring a backup from another location. In browsers, direct folder access is used only when the browser supports and grants it; otherwise, users download or select a backup file through the browser's native picker. The 21 supplied sticker images are bundled under `public/images/` and are available offline; favorites and recent selections are stored locally.

### Theme transition component attribution

The reusable `AnimatedRays` component adapts [Vengeance UI's Animated Rays](https://www.vengenceui.com/components/animated-rays), installed in its registry with `npx shadcn@latest add https://raw.githubusercontent.com/Ashutoshx11/VengeanceUI/main/public/r/animated-rays.json`. It replaces the fixed rainbow/dark-mode observer with the current theme's accent colors, and removes blur/blend effects for a transform-only Android WebView sweep. The source repository is MIT-licensed; see `THIRD_PARTY_NOTICES.md`. No animation dependency is added.

Tasks, saved notes and study materials, flashcards, focus history, and the timetable are stored locally in IndexedDB. The planner migrates its existing browser copy on first use and then keeps its schedule and generator settings on-device. Website browser storage and Android app storage are separate; installing the APK does not automatically copy data from the website.

### Android Focus Mode permissions and limits

The Android Focus Mode timer stores its absolute end time in local IndexedDB and native app preferences. It uses exact alarms when Android grants that access and falls back to inexact alarms otherwise, so the focus timer does not require Alarms & reminders access to start. Without exact-alarm access, Android may delay background session cleanup; the foreground countdown still follows the saved deadline. Active sessions are restored after app relaunch. A force-stopped app can delay cleanup until Android starts Student OS again.

Automatic Do Not Disturb is optional and requires the user to grant Notification Policy Access in Android Settings. Student OS selects Priority mode for a focus session and records the previous interruption filter. At pause, cancellation, or session completion it restores that previous filter only if the current filter is still the one Student OS applied; if the user changes DND during the session, that manual change is preserved. If Notification Policy Access is revoked before restoration, Android prevents the app from restoring the filter; the pending restoration is surfaced in Focus Mode and can be retried after access is granted again.

App blocking is not included in the Android build. The APK does not declare an AccessibilityService or query installed apps. Automatic Do Not Disturb remains optional and requires Notification Policy Access; the focus timer and alarm-based session cleanup remain available. Do not claim DND restoration or background restart behavior is verified until those flows have been tested on a physical Android device.

The app picker queries only user-installed apps with a launcher entry, using a `MAIN`/`LAUNCHER` `<queries>` declaration. Student OS and system apps are excluded. It does not request `QUERY_ALL_PACKAGES`, and the selected package names stay on-device.

This build targets private/sideloaded APK distribution. Do not claim DND restoration or background restart behavior is verified until those flows have been tested on a physical Android device.

There is currently no authenticated study-data sync API. Supabase is used for server-side AI request accounting, not for syncing tasks or study materials. Local changes remain on-device when connectivity returns. Do not configure automatic cloud sync until account identity, explicit user consent, and conflict/deletion handling are implemented; a blind remote overwrite could lose local work. Restoring a ZIP backup currently replaces the local dataset after confirmation.

Before sharing publicly, review AI provider terms and configure provider-side spending safeguards. Uploaded files are processed by the selected provider for that request and are not saved by Student OS.
