# Handoff: backend -> frontend

Date: 2026-12-03
Sheet row: QA-027 (contract); consumers QA-029 / QA-030
Status in sheet: QA-027 = `Server Done`; QA-029 = `In-Progress`; QA-030 = `Open`
Direction: backend -> frontend

## What changed

Auth API is live on `http://localhost:4000` and every dashboard route now requires the `sid` session cookie.

| Method | Path | Auth | Success body | Errors |
|---|---|---|---|---|
| GET | `/api/auth/config` | public | `{ signupOpen: boolean }` | — |
| POST | `/api/auth/register` | public | `201 { user: { id, username } }` | `403 "Registration closed"`, `409 "Username already taken"`, `400` validation |
| POST | `/api/auth/login` | public | `200 { user, expiresAt }` + `Set-Cookie: sid` | `401 "Invalid username or password"`, `429` + `Retry-After` seconds |
| POST | `/api/auth/logout` | cookie | `200 { ok: true }` | `401` |
| GET | `/api/auth/me` | cookie | `200 { user }` | `401` (stale cookie is cleared) |
| POST | `/api/auth/change-password` | cookie | `200 { ok: true }` | `400 "Current password is incorrect"`, `401` |

Validation: username 3-32 chars `[a-zA-Z0-9._-]`, stored lowercase (login is case-insensitive); password 8-128 chars. Errors use the existing `{ error: string }` shape.

## What the receiving agent must do

1. `frontend/src/lib/api.ts`: add `credentials: "include"` to **every** backend `:4000` fetch (worker `:4001` calls stay unchanged). Without it every dashboard request now returns `401`.
2. Add `fetchMe`, `login`, `register`, `logout`, `changePassword` in `api.ts`, types in `src/types/auth.ts`; do not store auth state in `localStorage`.
3. Login page: use `GET /api/auth/config` → hide the register link when `signupOpen === false`. On `429`, show the retry time from the `Retry-After` header (exposed via CORS).
4. Route guard + global `401` handling per QA-030: clear the query cache and redirect to `/login?redirect=<internal path>`.
5. Logout calls `POST /api/auth/logout` then clears the cache. Change-password lives on `/settings`.

## Files to open

- `backend/src/modules/auth/auth.routes.ts:1`
- `backend/src/services/auth.service.ts:1`
- `backend/src/lib/cookies.ts:1`
- `backend/src/middlewares/require-auth.ts:1`
- `backend/src/app.ts:32`
- `docs/qa/auth-sessions.md:1`

## Evidence

- `cd backend && bun run typecheck` → exit 0
- Runtime: `GET /api/jobs` without cookie → `401`; `GET /api/auth/config` → `{"signupOpen":true}`; `OPTIONS /api/jobs` → `204` with `Access-Control-Allow-Credentials: true`
- Full contract + smoke results: `docs/qa/auth-sessions.md`

## Constraints

- Do not edit `backend/**` or `whatsapp-worker/**`.
- Local dev: `SameSite=Lax` works because `localhost:5173` and `localhost:4000` are same-site. Production (Vercel + hosted API) needs `COOKIE_SECURE=true` in backend env so the cookie becomes `SameSite=None; Secure`; without it the browser will not send the cookie cross-site.
- `CORS_ORIGIN` must stay the exact frontend origin (never `*`) because credentialed CORS forbids `*`.
- Open questions / assumptions: response bodies are minimal (`user`, `expiresAt`, `ok`); if the login page needs a display name, extend `/api/auth/me` in a new row instead of adding fields silently.
