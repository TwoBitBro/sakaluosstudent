# Student OS API

The app has no user accounts. Tasks, saved notes, flashcards and focus history stay in the visitor's browser and are not sent to these routes.

## AI study actions

### `POST /api/ai`

Send `multipart/form-data` with:

- `feature`: `tutor`, `explain`, `summarize`, `questions`, `notes`, or `doubt`.
- `provider`: optional compatibility field (`gemini` or `openrouter`). The server internally falls back to the first configured provider when it is omitted.
- `prompt`: optional student request, up to 12,000 characters.
- `file`: optional PDF/JPG/PNG/WEBP/GIF, up to 15 MB. MIME type and basic file signature are checked.

The request requires at least a prompt or file. A server-side key for a configured provider is required. Provider selection is managed by the server so the student interface does not expose provider details. On success the response is `{ "answer", "provider", "remaining", "limit", "monthlyRemaining", "monthlyLimit", "model" }`. Files are sent to the selected provider for that request and are not persisted by Student OS.

### `GET /api/ai`

Returns the configured providers and the shared public quota. Provider keys are never returned.

Possible status codes include `400` for invalid input, `413` for oversized uploads, `415` for unsupported/mismatched files, `429` for exhausted shared limits, `502` for provider errors, `503` for missing credentials or paused AI, and `504` for a timeout.

Daily shared, monthly shared, per-provider daily and global daily request allowances are reserved transactionally before provider dispatch. Failed requests count toward limits. Input/output tokens and provider/model metadata are recorded. Request caps are not a dollar-denominated cost limit and cannot guarantee that an upstream provider will not charge the operator.

## Device data

There are no server routes for tasks, saved notes or imported documents. Personal data is stored in the browser's versioned IndexedDB database. Existing localStorage copies are migrated once without replacing them. Settings exports a versioned ZIP containing local records, imported file blobs, and permitted local preferences; credential-like fields are excluded. Restore validates the archive, creates a local safety copy, requests confirmation, replaces records transactionally, and verifies record counts. On Android, the native Storage Access Framework persists access to a user-selected folder without broad storage permission. Browsers use a user-granted folder when supported and otherwise rely on download and file-picker workflows. Stickers are bundled locally, and favorites/recent selections are stored with local user preferences. There is no automatic backup or cloud upload.
