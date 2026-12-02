# Backend to Frontend Handoff: JA-010 Score Justification

Date: 2026-11-30
From: Backend
To: Frontend
Topic: JA-010 Score justification (matched/missing skills + weight in matchReason)
Sheet Row: 11

## Summary of Changes
- Updated `backend/src/modules/jobs/job-scorer.ts`:
  - `SYSTEM_PROMPT` now directs Groq to return concise justification (matched skills, missing skills, exp weight/fit).
  - In `scoreJob()`, matchReason is formulated with explicit structured details: `<score>% — <matched> matched, <missing> missing; <reason/exp details>`.
  - Empty resume skills fallback is preserved: `Resume skills unavailable; score based on posting only`.
  - PII sanitization via `sanitizeReason()` ensures email addresses and control characters are stripped.
  - No new DB columns or migrations. Uses existing `Job.matchReason` string.

## Contract / Verification
- Backend gate: `cd backend && bun run typecheck` (exit code 0).
- Frontend consumer:
  - JA-002 / JA-003 / JA-010: Display `matchReason` on job cards (line-clamped) and in the right drawer (`?job=id`).
  - For SKIPPED jobs, display label as "No match reason" reusing this exact detailed `matchReason`.
