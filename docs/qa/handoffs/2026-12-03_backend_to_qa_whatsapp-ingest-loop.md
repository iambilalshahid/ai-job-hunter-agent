# Handoff: backend -> qa

Date: 2026-12-03
Sheet row: none - new work (QA intake required)
Status in sheet: n/a (row not created yet; use verbatim `get_status_list()` value for the new row)
Direction: backend -> qa

## What changed
- Worker dedupe: `whatsapp-worker/src/services/forward-dedupe.ts:1` (new) persists per-message state in `forwarded_messages.json` with retry backoff 1m/2m/5m/15m/30m/1h/6h; `done` entries are never re-sent.
- Worker forwarding: `whatsapp-worker/src/services/forwarding.ts:17` classifies 2xx and non-429 4xx as terminal, 429/5xx/network as retry; `forwarding.ts:36` suppresses already-handled messages; `forwarding.ts:63` records the outcome; `forwarding.ts:69`/`:71` logs the ingest response body (`created` / `duplicate` / `skipped_no_email` / `skipped_noise`).
- Message ids now passed from all three entry points: `whatsapp-worker/src/services/client.ts:84` (`message_create`), `whatsapp-worker/src/services/channels.ts:139` (add-channel backfill), `whatsapp-worker/src/services/channels.ts:163` (save-channels backfill), `whatsapp-worker/src/services/forwarding.ts:85` (60s poll).
- Backend: `POST /api/jobs/ingest` returns `200` for `skipped_noise` too (`backend/src/modules/jobs/jobs.routes.ts:18`); only `created` stays `201`.
- Root cause of "jobs not showing": Gemini free tier is 20 requests/day. `backend/src/services/ai/geminiClient.ts:47` threw `429 RESOURCE_EXHAUSTED`; `backend/src/services/jobs.service.ts:43-48` mapped it to `502` before any insert, so no Job row existed. The 60s poll then re-forwarded the same last-5 messages every minute foreground, because a failed post never got a dedupe hash in the DB, burning the daily quota within minutes.

## What the receiving agent must do
1. Intake this as a new QA finding (suggested topic `docs/qa/whatsapp-ingest-quota.md`, suggested id `QA-025` if free) with severity and exact `file:line` above; add the sheet row with `Problem Type = Backend`, `Assign To = Backend`.
2. Verify statically: dedupe key includes `sourceRef + messageId`, 429 is retryable, `done` is terminal, `.gitignore` covers `forwarded_messages.json`, and `skipped_noise` maps to 200.
3. Review the lead's runtime evidence, do not re-run it yourself: worker logs must show `Forwarded from <jid> -> 201 {"status":"created",...}` after quota recovery, and `curl http://localhost:4000/api/jobs?limit=5` must include that row. Record the commands and outputs in the note.
4. Mark `VERIFIED` or `REOPENED` with evidence; only QA owns that transition.

## Files to open
- `whatsapp-worker/src/services/forward-dedupe.ts:1`
- `whatsapp-worker/src/services/forwarding.ts:17`
- `whatsapp-worker/src/services/forwarding.ts:36`
- `whatsapp-worker/src/services/forwarding.ts:63`
- `whatsapp-worker/src/services/forwarding.ts:85`
- `whatsapp-worker/src/services/client.ts:89`
- `whatsapp-worker/src/services/channels.ts:139`
- `whatsapp-worker/src/services/channels.ts:163`
- `backend/src/modules/jobs/jobs.routes.ts:18`
- `backend/src/services/jobs.service.ts:43`
- `backend/src/services/ai/geminiClient.ts:47`

## Evidence
- Gate run: `cd backend && bun run typecheck` -> exit 0
- Worker has no typecheck/lint/test script; bundle-only check `bun build ./index.ts --target=bun --external whatsapp-web.js --external puppeteer --external qrcode-terminal` -> exit 0
- Dedupe logic check with temp state file: fresh not suppressed; after fail suppressed within 1m and free after 1m; second fail backoff 2m; `done` suppressed indefinitely; no-id key returns null
- Log/note: `2026-12-03T17:39Z` live Gemini probe returned `429 ... limit: 20, model: gemini-3.8-flash ... retry in 14h20m`; DB had 0 rows after 2026-12-01 and none for `120363413264546085@g.us`

## Constraints
- Own only `docs/qa/**`; do not edit `backend/**` or `whatsapp-worker/**`.
- Do not restart the WhatsApp worker: it holds live auth state (`whatsapp-worker/.wwebjs_auth/`), and the lead runs that step.
- Do not call mutating endpoints (`POST /api/jobs/ingest`, `POST /api/applications/:jobId/send`).
- Open questions / assumptions: quota recovery needs a new Gemini key/billing or ~14h wait; historical posts older than the poll's last 5 per JID will not be re-processed unless the lead raises the poll limit.
