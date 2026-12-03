# Handoff: backend -> frontend

Date: 2026-12-03
Sheet row: QA-033 (backend, `In-Progress` until the migration is applied), QA-034 (Swagger, `Server Done`), QA-035 (frontend follow-up, `Open`)
Status in sheet: In-Progress / Server Done / Open
Direction: backend -> frontend

## What changed
- **Per-user data.** Every profile, job, application and resume now belongs to the signed-in account. All existing endpoints keep their response shapes; `Job` and `Application` objects gain a nullable `userId` field. Another user's job/resume id returns `404`.
- **Open sign-up.** `AUTH_ALLOW_SIGNUP` now defaults to `true`, so `GET /api/auth/config` → `{ signupOpen: true }` even after the first account. Auth contract from QA-027 is unchanged (`register` → `201 {user}` without a cookie, then `login` → `200 {user, expiresAt}` + `sid` cookie).
- **New endpoint:** `GET /api/profile/ingest-key` → `200 { ingestKey: "jak_<userId>_<signature>" }`; `503 { error }` when the server has no `INGEST_KEY_SECRET`; `401` without a session.
- **Ingest:** `POST /api/jobs/ingest` now requires a personal ingest key in `x-api-key` (worker only, not the frontend).
- **API docs:** Swagger UI at `GET /api/docs`, raw spec at `GET /api/docs/openapi.json`.
- Reason: lead decision 2026-12-03 — each user signs up and sees only their own data.

## What the receiving agent must do
1. Settings: add a "WhatsApp ingest key" card using `GET /api/profile/ingest-key` (masked value + Copy button + one line: paste into `whatsapp-worker/.env` as `INGEST_API_KEY`). Handle `503` with an admin message.
2. Keep the register link visible whenever `signupOpen` is `true`.
3. Clear the TanStack Query cache on login and logout so one account never sees another account's cached lists.
4. Use `http://localhost:4000/api/docs` as the contract reference; regenerate/align `frontend/src/types/**` if needed.

## Files to open
- `backend/src/docs/openapi.ts:1` (full contract)
- `backend/src/modules/profile/profile.routes.ts:31` (ingest-key route)
- `backend/src/services/ingest-key.service.ts:1`
- `backend/src/config/env.ts:39` (`AUTH_ALLOW_SIGNUP` default)
- `frontend/src/lib/api.ts`, `frontend/src/hooks/use-auth.ts` (consumers)

## Evidence
- Gate run: `cd backend && bun run typecheck -> exit 0`
- Isolated runtime check (fresh SQLite DB, port 4100, no real keys): two accounts, B sees 0 of A's jobs/resumes/applications, B `GET`/`send` A's job → 404, ingest key tamper → 401, valid key → job lands in A only, logout → `/me` 401, `/api/docs/openapi.json` → 200 (24 paths).

## Constraints
- Own only `frontend/**`; do not edit `backend/**`.
- Do not mark `Verified`; that belongs to QA.
- Open questions / assumptions: the migration is not yet applied to Turso (lead permission pending), so against the shared backend these endpoints behave as described only after `bun prisma/migrate-turso.ts` has run.
