# WhatsApp ingest quota-burn loop — QA note

- **Date:** Thu Dec 03 2026
- **Finding:** **QA-031** (`Admin bug report` row 31)
- **Owner:** Backend (worker + ingest)
- **Status:** `QA` — **static PASS**, runtime evidence **PENDING from lead**
- **Handoff:** `docs/qa/handoffs/2026-12-03_backend_to_qa_whatsapp-ingest-loop.md`
- **Sheet:** `AI Job Agent - QA Bug Tracking` / `Admin bug report`

## Problem (lead-visible)

"Jobs nahi aa rahi" — worker har 60s me wahi last-5 messages re-forward kar raha tha. Gemini free tier **20 requests/day** khatam hone par `429 RESOURCE_EXHAUSTED` aata tha, backend `502` de deta tha **insert se pehle**, isliye koi `Job` row banti hi nahi thi, aur agla poll phir wahi post score karta tha — quota minutes me burn.

## Fix under review (backend-owned)

| Area | File:line | Change |
|---|---|---|
| Dedupe store | `whatsapp-worker/src/services/forward-dedupe.ts:1` (new) | `forwarded_messages.json`, per-message `{status, attempts, lastAttemptAt}`, atomic tmp+rename, prune at 2000 |
| Backoff ladder | `forward-dedupe.ts:22` | `1m/2m/5m/15m/30m/1h/6h`; `done` never retried (`:86-91`) |
| Classification | `whatsapp-worker/src/services/forwarding.ts:14-17` | `2xx` + non-429 `4xx` terminal; `429`/`5xx`/network retry |
| Suppression / record | `forwarding.ts:36`, `:63` | skip already-handled; record outcome |
| Response body log | `forwarding.ts:65-72` | logs `created` / `duplicate` / `skipped_*` |
| Message ids | `client.ts:89`, `channels.ts:139`, `channels.ts:163`, `forwarding.ts:85` | `message_create`, add-channel backfill, save-channels backfill, 60s poll |
| Ingest status | `backend/src/modules/jobs/jobs.routes.ts:13-21` | `skipped_noise` → `200`; only `created` → `201` |
| Root cause chain | `jobParser.ts:118` → `geminiClient.ts:47` → `jobs.service.ts:42-48` | 429 throws → mapped to `502` before `prisma.job.create` |

## Static verification (QA, read-only) — PASS

| # | Claim | Evidence | Result |
|---|---|---|---|
| S1 | dedupe key = `sourceRef + messageId` | `forward-dedupe.ts:63-65` (`${sourceRef}:${messageId}`) | PASS |
| S2 | 429 retryable, 2xx/non-429 4xx terminal | `forwarding.ts:14-17` (`status !== 429`) | PASS |
| S3 | `done` is terminal, backoff applies to `retry` | `forward-dedupe.ts:86-91` | PASS |
| S4 | `.gitignore` covers state file | `whatsapp-worker/.gitignore:7-8` (`forwarded_messages.json`, `.tmp`) | PASS |
| S5 | `skipped_noise` → 200 | `jobs.routes.ts:13-21`; `IngestResponse` includes `skipped_noise` (`types/job.ts:31`) | PASS |
| S6 | all three entry points pass ids | `client.ts:89`, `channels.ts:139`, `channels.ts:163`, `forwarding.ts:85` | PASS |
| S7 | 429 → 502 before insert, no partial row | `jobParser.ts:118` throws, no catch; `jobs.service.ts:42-48`; `prisma.job.create` only after scoring | PASS |
| S8 | error path does not poison success | success records `done`; failure records `retry` | PASS |

**Gates (dev-provided; QA did not re-run):** `cd backend && bun run typecheck` → exit `0`; worker bundle-only `bun build ./index.ts --target=bun --external whatsapp-web.js --external puppeteer --external qrcode-terminal` → exit `0`. Worker has **no** typecheck/lint/test script — QA does not claim tests ran.

## Runtime evidence — PENDING (lead supplies)

QA **must not** restart the worker (live `.wwebjs_auth`) and **must not** call `POST /api/jobs/ingest`. Lead runs:

```bash
cd whatsapp-worker && bun start
# expect on a new/unsuppressed post:
# Forwarded from <jid> -> 201 {"status":"created","id":<n>}
curl -s "http://localhost:4000/api/jobs?limit=5"
# expect the same <n> row in the response
```

Paste both outputs here. On evidence → `VERIFIED`; on failure/still-502 → `REOPENED` with the exact log line.

**Blocker:** Gemini free tier 20 req/day exhausted (probe `2026-12-03T17:39Z`, retry ~`14h20m`, model `gemini-3.8-flash`). Until quota recovers (new key/billing or ~14h), `429 → 502` is expected and **not** a regression of this fix, as long as the worker logs `retry` backoff instead of re-scoring every 60s.

## Case coverage

- **Best:** after quota recovery one new post → `201 created` → row visible; subsequent polls suppressed as `done`.
- **Worst:** quota still exhausted → `502` → `retry` recorded, next attempt only after backoff (no 60s foreground re-score).
- **Edge:** `401/403` misconfig is terminal → message marked `done` and never retried (see risk 1).
- **Edge:** message without id → dedupe bypassed (old behaviour).
- **Edge:** corrupt `forwarded_messages.json` → clean start, one re-forward possible.
- **Edge:** posts older than poll `last-5` per JID are not reprocessed unless poll limit is raised (documented assumption).

## Preventive / proactive risks (INFO/LOW — do not block static PASS)

1. **LOW — auth misconfig drops messages permanently:** `isTerminalStatus` treats `401/403` as `done`, so a wrong `INGEST_API_KEY` would silently discard that message forever. Suggested: treat `401/403` as `retry` (or log a loud warning) instead of `done`. Owner: backend. Gate: `typecheck`.
2. **INFO — prune can re-send `done` entries:** `persist()` evicts oldest `lastAttemptAt` regardless of status; if a still-in-poll-window message is pruned, it can be re-forwarded once. Prefer evicting `retry` entries first. Owner: backend.
3. **INFO — `6h` ladder never gives up:** after the last rung a failed post retries every 6h forever. Acceptable, but an alert/log once the ladder is exhausted would make stuck posts visible. Owner: backend.
4. **INFO — no-id fallback:** messages without an id still bypass dedupe by design; keeps old behaviour, no regression.

## Verdict

**Static PASS — runtime PENDING.** Row stays `QA` until the lead pastes worker log + `curl /api/jobs` evidence; then QA sets `Verified` or `Re-Open`s with the exact failing line. No source, DB, endpoint or live process was touched by QA.
