# Gemini AI Upgrade, VLM, Preferences & Scam Detection QA
Date: 2026-12-01

## Verification Gates
- `cd backend && bun run typecheck` (`tsc --noEmit`) -> exit `0`
- `cd frontend && bun run lint && bun run build` (`oxlint` + `tsc -b && vite build`) -> exit `0`

## Contract & Wiring Checks

| Check | Status | Evidence |
|---|---|---|
| `env.ts` uses `AGENT_API_KEY` (not `GEMINI_API_KEY`) | PASS | `backend/src/config/env.ts:21`, `backend/src/services/ai/geminiClient.ts:12`, `grep -rnE "AGENT_API_KEY\|GEMINI_API_KEY" backend/src/` (0 `GEMINI_API_KEY` hits) |
| `schema.prisma` <-> `backend/` <-> `frontend/src/lib/api.ts` & `src/types/` | PASS | `backend/prisma/schema.prisma:45-119`, `backend/src/services/jobs.service.ts:70-108`, `frontend/src/types/job.ts:6-36`, `frontend/src/types/profile.ts:1-18` |
| Scam jobs (`scamRiskScore >= 60` / `isSuspectedScam`) blocked from `PENDING` & disabled in UI | PASS | `backend/src/services/ai/jobParser.ts:121`, `backend/src/services/jobs.service.ts:65-68`, `frontend/src/lib/job-fit.ts:14-16`, `frontend/src/components/jobs/job-drawer.tsx:131-134,188`, `frontend/src/components/jobs/jobs-cards.tsx:113,136` |
| Preferences (`GET/PUT /api/profile/preferences`) & resume skill extraction wiring | PASS | `backend/src/modules/profile/profile.routes.ts:11-26`, `frontend/src/lib/api.ts:164,172`, `backend/src/services/ai/resumeParser.ts:29` |

## Findings
No blocking or functional bugs found.
- **QA-011 (INFO / Preventive):** `frontend/src/lib/job-fit.ts:25` still has a legacy comment referencing `GROQ_API_KEY` instead of `AGENT_API_KEY` (non-blocking, cosmetic).

## Verdict
**PASS**
