# Auth: User/Session model, auth API, route protection — backend fix log

- **Date:** Thu Dec 03 2026
- **Findings:** **QA-026**, **QA-027**, **QA-028** (`Admin bug report` rows 26-28)
- **Owner:** Backend
- **Status:** `Server Done` — awaiting QA verification
- **Handoff:** `docs/qa/handoffs/2026-12-03_backend_to_frontend_QA-027.md`
- **Sheet:** `AI Job Agent - QA Bug Tracking` / `Admin bug report`

## What was delivered

| Finding | Scope | Files |
|---|---|---|
| QA-026 | `User` + `Session` tables, additive migration, username stored lowercase | `backend/prisma/schema.prisma:112`, `backend/prisma/migrations/20261203230816_auth_user_session/migration.sql:1` |
| QA-027 | register / login / logout / me / change-password, argon2id, httpOnly cookie, 5-per-15m rate limit, reset script | `backend/src/modules/auth/auth.routes.ts:1`, `backend/src/services/auth.service.ts:1`, `backend/src/validation/auth.ts:1`, `backend/src/lib/cookies.ts:1`, `backend/scripts/reset-password.ts:1` |
| QA-028 | `requireAuth` on every dashboard `/api` route, `/api/jobs/ingest` stays public with `x-api-key`, CORS credentials | `backend/src/middlewares/require-auth.ts:1`, `backend/src/app.ts:42`, `backend/src/modules/jobs/jobs.routes.ts:8` |
| Shared | env keys `SESSION_TTL_DAYS`, `AUTH_ALLOW_SIGNUP`, `COOKIE_SECURE`; `HttpError` can carry response headers | `backend/src/config/env.ts:29`, `backend/src/middlewares/error-handler.ts:4` |

## Contract (for QA and frontend)

| Method | Path | Auth | Success | Notes |
|---|---|---|---|---|
| GET | `/api/auth/config` | public | `200 {signupOpen:boolean}` | login page hides the register link |
| POST | `/api/auth/register` | public | `201 {user:{id,username}}` | first account only unless `AUTH_ALLOW_SIGNUP=true`; after that `403 {"error":"Registration closed"}` |
| POST | `/api/auth/login` | public | `200 {user,expiresAt}` + `Set-Cookie: sid=...; HttpOnly; Path=/; SameSite=Lax` | wrong credentials `401 {"error":"Invalid username or password"}`; 6th failure in 15m `429` + `Retry-After` |
| POST | `/api/auth/logout` | cookie | `200 {ok:true}` + cleared cookie | deletes the Session row |
| GET | `/api/auth/me` | cookie | `200 {user:{id,username}}` | missing/expired/revoked cookie → `401`, cookie cleared |
| POST | `/api/auth/change-password` | cookie | `200 {ok:true}` | wrong current password `400`; deletes every other session |
| * | `/api/jobs/*` (except `POST /ingest`), `/api/applications/*`, `/api/resume/*`, `/api/profile/*` | cookie | unchanged | no/expired cookie → `401` |
| POST | `/api/jobs/ingest` | `x-api-key` | unchanged | worker keeps its existing key path; no cookie needed |

## Static verification

- Session id = `sha256(raw token)`; raw token only lives in the `sid` cookie (`auth.service.ts:29`, `:76`). Password hashes are argon2id via `Bun.password` (`auth.service.ts:89`, `:112`).
- Login is generic on failure and rate-limited in-memory per `username|ip`: 5 failures / 15 min (`auth.service.ts:20-64`).
- Expired session is deleted on lookup (`auth.service.ts:135-138`); `requireAuth` clears the stale cookie (`require-auth.ts:20-22`).
- `POST /api/jobs/ingest` is registered before `jobsRouter.use(requireAuth)` (`jobs.routes.ts:8`, `:31`), so the worker is unaffected.
- CORS: `Access-Control-Allow-Credentials: true`, `Access-Control-Allow-Headers: ...x-api-key`, `Access-Control-Expose-Headers: Retry-After`, methods include `PUT` (profile prefs) (`app.ts:32-38`).

## Gates and runtime evidence (dev-provided)

```text
cd backend && bun run db:generate   -> exit 0 (Prisma Client 7.10.1)
cd backend && bun run typecheck     -> exit 0
local migrate deploy (file:./data/app.db) -> "All migrations have been successfully applied." (6 migrations)
Turso ai-job-agent -> User, Session, User_username_key, Session_userId_idx, Session_expiresAt_idx verified via sqlite_master
```

Runtime checks against the live dev API (`http://localhost:4000`):

```text
GET  /api/health                 -> 200
GET  /api/jobs                   -> 401
GET  /api/auth/me                -> 401
GET  /api/profile/preferences    -> 401
GET  /api/resume                 -> 401
GET  /api/applications           -> 401
GET  /api/auth/config            -> {"signupOpen":true}
POST /api/auth/login (bad creds) -> 401
OPTIONS /api/jobs                -> 204, Allow-Credentials: true, methods include PUT, headers include x-api-key
```

Service-level smoke on a **copy** of `backend/data/app.db` (no live DB writes):

```text
register admin                -> {id:1, username:"admin"}
second register               -> 403 Registration closed
login wrong password          -> 401 Invalid username or password
login "ADMIN"                 -> user admin (case-insensitive)
me with session A/B           -> both resolve
change password wrong current -> 400
change password correct       -> session A kept, session B revoked, old password 401, new password works
logout                        -> session gone (null)
5 bad logins then 6th         -> 401 x5 then 429 Retry-After 900
expired session lookup        -> null and Session row deleted
Zod "bad name!"               -> rejected
```

## Case coverage

- **Best:** register → login → me → change-password → logout → me = 401; dashboard routes work with the cookie.
- **Worst:** 6 login failures → `429` with `Retry-After`; expired/revoked cookie → `401` and cookie cleared; two sessions → change-password revokes the other.
- **Edge:** username case (`Admin`/`admin`) maps to one account; `AUTH_ALLOW_SIGNUP=false` closes registration after the first user; missing `sid` never reaches a route handler; OPTIONS preflight is unauthenticated.

## Preventive / proactive risks (INFO/LOW — do not block verification)

1. **HIGH (backlog, not this row) — Turso has no `_prisma_migrations` history.** The cloud DB was created without `prisma migrate` bookkeeping, and Prisma CLI 7 rejects the `libsql://` URL for `migrate deploy`. This migration was applied to Turso with explicit additive DDL and verified. Future schema changes need the same manual path or a one-time migration-history bootstrap. Owner: backend.
2. **LOW — login rate limit is in-memory** and resets when the API restarts (`auth.service.ts:20`). Fine for one process; move to a shared store if the API is ever scaled horizontally.
3. **LOW — worker `:4001` still serves `Access-Control-Allow-Origin: *` with no auth** (already logged as out-of-scope in QA-028). It can control WhatsApp; treat as a follow-up.
4. **INFO — per-user data separation is deliberately not done** (`Job`/`Application`/`UserProfile` stay global). QA-026 marked it a later task; current model is single-owner.

## Verdict

Backend implementation complete; rows set to `Server Done`. QA should verify the static contract above and, if needed, exercise the flow on a local copy only — do not create a real account on the shared Turso DB without the lead's approval.
