# Handoff: backend -> frontend

Date: 2026-11-30
Sheet row: 2 (JA-001)
Status in sheet: Devdone
Direction: backend -> frontend

## What changed
- `POST /api/jobs/ingest` now scores before insert. Response shape widened:
  - `200 {status:"skipped_no_email", id:null}` — no Job row is created when Groq returns no `applyEmail`.
  - `200 {status:"duplicate", id:number}` — unchanged.
  - `201 {status:"created", id:number}` — `NEW` only when `GROQ_API_KEY` is absent; otherwise `PENDING`/`SKIPPED`.
  - `502 {error:"Job scoring failed"}` on Groq 5xx/invalid JSON, with no partial row.
- Root cause: the old flow inserted a `NEW` row first and called `scoreJob()` asynchronously, so no-email posts were saved.

## What the receiving agent must do
1. Check `frontend/src/lib/api.ts` and any ingest caller for a local ingest response type; widen it to `{ status: "duplicate" | "created" | "skipped_no_email"; id: number | null }` if one exists.
2. Treat `id:null` as a valid success for `skipped_no_email`; do not dereference it as a number.
3. No UI/skip-reason change belongs to this row's backend half — JA-002/JA-003/JA-010 own that rendering.

## Files to open
- `backend/src/services/jobs.service.ts:28`
- `backend/src/modules/jobs/job-scorer.ts:20`
- `backend/src/modules/jobs/jobs.routes.ts:14`
- `backend/src/types/job.ts:30`
- `frontend/src/lib/api.ts:24` (read-only for contract check)

## Evidence
- Gate run: `cd backend && bun run typecheck` -> exit `0`
- Screenshot / log / note: sheet `Screenshot` column empty; `get_bug_screenshot("")` -> `Empty URL`; `docs/qa/job-card-email-drawer.md` + sheet row 2 comment used as case evidence.

## Constraints
- Own only `frontend/**`; do not edit `backend/**`.
- Do not mark `Verified`; that belongs to QA.
- Open questions / assumptions: none. No migration, no new column, no worker edit (it logs only HTTP status).
