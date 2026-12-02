# Handoff: backend -> frontend

Date: 2026-11-30
Sheet row: 6 (JA-005)
Status in sheet: Devdone
Direction: backend -> frontend

## What changed
- `POST /api/resume` now extracts skills once from the uploaded PDF and stores them on the resume entry.
- `GET /api/resume`, `POST /api/resume`, `PATCH /api/resume/:id/active`, `DELETE /api/resume/:id` all return `ResumeRecord` with the new field `skills: string[]`.
- `scoreJob()` now uses only the active resume's stored skills; the hardcoded TypeScript/React/Node/Bun profile was removed. With no skills, `matchReason` is exactly `Resume skills unavailable; score based on posting only`.
- Root cause: the scorer assumed a fixed profile and upload metadata had no skills.

## What the receiving agent must do
1. Add `skills: string[]` to `ResumeMeta` in `frontend/src/types/resume.ts` (JA-007 owns the editable chips on `/resumes`).
2. Treat `skills: []` as the honest empty state for scanned/encrypted PDFs: show the hint, no invented skills, no fake fit badge (JA-008).
3. `skills` comes from upload-time extraction; edits go through `PATCH /api/resume/:id/skills` (JA-006), not through re-upload.

## Files to open
- `backend/src/services/skill-extractor.ts:120`
- `backend/src/services/resume.service.ts:40`
- `backend/src/services/resume.service.ts:65`
- `backend/src/modules/jobs/job-scorer.ts:29`
- `backend/src/types/resume.ts:8`
- `frontend/src/types/resume.ts:1` (consumer to update)

## Evidence
- Gate run: `cd backend && bun run typecheck` -> exit `0`
- Synthetic text-PDF check: `extractSkillsFromPdf(...)` -> `["TypeScript","Node.js","Bun","React"]`
- Screenshot / log / note: sheet `Screenshot` column empty; `get_bug_screenshot("")` -> `Empty URL`; sheet row 6 comment used as case evidence.

## Constraints
- Own only `frontend/**`; do not edit `backend/**`.
- Do not mark `Verified`; that belongs to QA.
- Open questions / assumptions: no new package installed; no Prisma migration (resume metadata lives in `backend/data/resumes/index.json`).
