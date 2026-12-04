# Backend hardening 2026-12-04 — backend fix notes
BACKEND DONE 2026-12-04 21:10
Owner: backend agent. Worktree `.claude/worktrees/qa-046-fixes` (branch `fix/qa-046-backend`). Rows from BugLens sheet (problem_type Backend). QA evidence lives in `backend-hardening-2026-12-04-verification.md`.
Isolated backend for QA: http://localhost:4100 (NODE_ENV=development, CORS_ORIGIN=http://localhost:5174, no AI/mail/Cloudinary keys).

## QA-053 — Error handler: malformed JSON 500 → 400, oversized body 500 → 413, no raw error leak
Status: FIXED
Files: backend/src/middlewares/error-handler.ts:24 (bodyParserError), backend/src/middlewares/error-handler.ts:38 (errorHandler)
Fix summary: errorHandler now maps body-parser errors: `type === "entity.parse.failed"` → 400 `{ error: "Malformed JSON body" }`, `entity.too.large` → 413 `{ error: "Request body too large" }`, any other 4xx `status`/`statusCode` → that status (message only when http-errors `expose` is true, else "Bad request"). These are not logged at error level (pino-http logs them as warn). HttpError keeps its own status/message (5xx HttpErrors like 502/503 keep their deliberate client text). Any other (unknown) error → 500 `{ error: "Internal server error", requestId }` in EVERY environment (also development), the full error (Prisma code frame, paths) is only logged with the request id. `requestId` is an additive field. HttpError got an optional 4th ctor arg `details` (merged into the body next to `error`) used by QA-054.
Deliberately not changed: JSON limit stays 10mb (app.ts:31); `{ error }` shape unchanged.
How QA can verify:
- `curl -s -w ' %{http_code}\n' -X POST -H 'content-type: application/json' --data '{"username":"x' http://localhost:4100/api/auth/login` → `{"error":"Malformed JSON body"} 400`
- `head -c 11000000 /dev/zero | tr '\0' a > /tmp/big.txt; curl -s -w ' %{http_code}\n' -X POST -H 'content-type: application/json' --data-binary @/tmp/big.txt http://localhost:4100/api/auth/login` → `{"error":"Request body too large"} 413`
- Empty body with content-type json: `curl -s -w ' %{http_code}\n' -X POST -H 'content-type: application/json' http://localhost:4100/api/auth/login` → `{"error":"Invalid login payload..."} 400` (body parsed as {} → Zod 400)
- Valid JSON unchanged (login/register work as before). Any unexpected 500 now returns `{"error":"Internal server error","requestId":...}` (see QA-052 curls before that fix for a Prisma-500 example).
Gate output: `$ tsc --noEmit` → exit 0

## QA-054 — parseOrThrow keeps the first Zod issue (additive `issues`)
Status: FIXED
Files: backend/src/validation/parse.ts:11, backend/src/middlewares/error-handler.ts:45
Fix summary: parseOrThrow uses safeParse; on failure it throws 400 with `error: "<route message>: <path> — <zod message>"` (first issue; no path → just the message) and an additive `issues: [{ path, message }]` (all issues, path joined with "."). `error` stays a string, so the frontend contract (`data.error`) is unchanged. Route messages ("Invalid registration payload" etc.) are kept as the prefix. Applies to every route that uses parseOrThrow (auth register/login/change-password, preferences, ingest, send, resume upload/skills, plus the new QA-052 schemas).
How QA can verify:
- `curl -s -X POST -H 'content-type: application/json' --data '{"username":"ab","password":"1234567"}' http://localhost:4100/api/auth/register` → 400 `{"error":"Invalid registration payload: username — Username must be at least 3 characters","issues":[{"path":"username",...},{"path":"password","message":"Password must be at least 8 characters"}]}` (no account created)
- `--data '{"username":"validname","password":"1234567"}'` → `error` names the password rule.
- Non-object body: `curl -s -X POST -H 'content-type: application/json' --data '[]' http://localhost:4100/api/auth/login` → 400 `"Invalid login payload: Invalid input: expected object, received array"`, issues path "".
- Preferences: `curl -s -b <cookie> -X PUT -H 'content-type: application/json' --data '{"minMatchScore":500}' http://localhost:4100/api/profile/preferences` → 400 with the field in `error`.
Gate output: `$ tsc --noEmit` → exit 0

## QA-052 — Bad query/path/body values → 400 (Zod) instead of 500 with Prisma internals
Status: FIXED
Files: backend/src/validation/job.ts:5 (idParamSchema), backend/src/validation/job.ts:12 (listJobsQuerySchema), backend/src/validation/job.ts:29 (simulateJobSchema), backend/src/validation/resume.ts:21 (updateResumeProfileSchema), backend/src/validation/application.ts:5, backend/src/modules/jobs/jobs.routes.ts:37,47,56, backend/src/modules/resume/resume.routes.ts:70, backend/src/services/resume.service.ts (updateResumeProfile param type)
Fix summary: all four inputs now go through parseOrThrow → 400 with the Zod reason (QA-054 format).
- GET /api/jobs query: page int 1..1,000,000 (default 1), limit int 1..50 (default 12; was silently clamped to 50, now >50 is 400 — frontend sends 12), status = ALL | NEW | SKIPPED | PENDING | PENDING_LINK | APPLIED | FAILED (z.enum, so `constructor`/`toString` no longer match inherited keys), search ≤ 200 chars, hideNoise "true"|"false" (default true).
- Numeric ids (`GET /api/jobs/:id`, and `POST /api/applications/:jobId/send` via sendJobIdSchema): `/^\d{1,10}$/` and 1..2147483647 → `1abc`, `1e3`, ` 1`, `0`, `-1`, `99999999999999999999` are 400.
- POST /api/jobs/simulate body: rawText / imageBase64 / imageMimeType must be strings (optional).
- PATCH /api/resume/:id/profile body: introSummary string|null, experiences/projects/certificates/milestones arrays (≤100), confirmedSkills/suggestedSkills string arrays (≤100, ≤80 chars). Not strict: extra keys the frontend sends (primaryRole, yearsOfExperience, skills) are stripped like before.
Deliberately not changed: the 404 for unknown resume ids on /profile and /status is QA-056; length caps for rawText/introSummary are QA-060. Page beyond totalPages still returns empty `items` (200).
How QA can verify (cookie session `-b cj.txt` on http://localhost:4100):
- `curl -s -b cj.txt 'http://localhost:4100/api/jobs?page=abc'` → 400 `Invalid jobs query: page — Invalid input: expected number, received NaN`
- `?limit=abc` → 400; `?status=constructor` / `?status=toString` → 400 `Invalid jobs query: status — status must be one of ALL, NEW, ...`; `?status=ALL` and `?status=PENDING` → 200; `?page=999` → 200 with `items: []`
- `curl -s -b cj.txt http://localhost:4100/api/jobs/99999999999999999999` → 400 `Invalid job id: Id must be a positive integer`; `/api/jobs/1abc` → 400 (no longer job 1); `/api/jobs/2147483648` → 400 `Id is out of range`
- `curl -s -b cj.txt -X POST -H 'content-type: application/json' --data '{"rawText":123}' http://localhost:4100/api/jobs/simulate` → 400 `Invalid simulate payload: rawText — Invalid input: expected string, received number`
- `curl -s -b cj.txt -X PATCH -H 'content-type: application/json' --data '{"experiences":{"a":1},"introSummary":12345}' http://localhost:4100/api/resume/<id>/profile` → 400 (no profile write)
- No response contains a Prisma message or a file path (any unexpected 500 is now `Internal server error` + requestId, QA-053).
Gate output: `$ tsc --noEmit` → exit 0 (schemas also exercised directly with a bun script: every listed bad input → 400, valid inputs parse unchanged)

## QA-046 — Worker control API: loopback bind + Origin allowlist (CRITICAL)
Status: FIXED
Files: whatsapp-worker/src/config/env.ts:6 (WORKER_HOST), whatsapp-worker/src/config/env.ts:8 (WORKER_CORS_ORIGINS), whatsapp-worker/src/services/control-api.ts:15 (corsHeaders), whatsapp-worker/src/services/control-api.ts:28 (hostname), whatsapp-worker/src/services/control-api.ts:33 (403 guard), whatsapp-worker/.env.example
Fix summary: (1) Bun.serve now binds `hostname: WORKER_HOST` (default `127.0.0.1`), so the LAN IP is refused. (2) `Access-Control-Allow-Origin: *` is gone; the request Origin is echoed only when it is in `WORKER_CORS_ORIGINS` (comma list, exact match, trailing slash stripped, default `http://localhost:5173`), with `Vary: Origin`. (3) Any request whose Origin header is present and not allowed (incl. `Origin: null`) gets `403 {"error":"Origin not allowed"}` with no CORS headers, before any route runs — this also blocks no-cors form POSTs to /logout, /channels, DELETE /channels/:id. Requests without Origin (curl on this machine) work as before. All routes and response shapes unchanged, so the frontend on 5173 needs no change.
New env keys (whatsapp-worker/.env.example): `WORKER_HOST` (default 127.0.0.1), `WORKER_CORS_ORIGINS` (default http://localhost:5173). A deployed dashboard origin that talks to a worker must be added to WORKER_CORS_ORIGINS. If a machine resolves `localhost` to ::1 only and the dashboard cannot connect, set `WORKER_HOST=localhost`.
Not changed: no token auth on the control API (the loopback bind + Origin check close the browser/LAN vectors from the row); 500 bodies still carry err.message (local-only now). The live :4001 worker runs from the main checkout and is NOT affected until this branch is merged and the worker restarted (it currently still shows `*:4001`).
How QA can verify (isolated worker from this worktree; its frontend is on 5174, so start it with `WORKER_CORS_ORIGINS=http://localhost:5173,http://localhost:5174` and your usual `WORKER_PORT`, e.g. 4101):
- `ss -ltnp | grep 4101` → `127.0.0.1:4101` (not `*:4101`); `curl -s http://<LAN-IP>:4101/status` → connection refused
- `curl -s -i http://127.0.0.1:4101/status` (no Origin) → 200, no ACAO header
- `curl -s -i -H 'Origin: http://localhost:5174' http://127.0.0.1:4101/status` → 200 + `Access-Control-Allow-Origin: http://localhost:5174`
- `curl -s -i -H 'Origin: https://evil.example' http://127.0.0.1:4101/status` → 403 `{"error":"Origin not allowed"}`, no ACAO
- `curl -s -i -X POST -H 'Origin: https://evil.example' -H 'content-type: text/plain' --data x http://127.0.0.1:4101/logout` → 403, session stays linked (/status still connected)
- `curl -s -i -X OPTIONS -H 'Origin: https://evil.example' http://127.0.0.1:4101/status` → 403; with `Origin: http://localhost:5174` → 204 + ACAO
- Dashboard /whatsapp on 5174 still loads status/QR/channels.
My own run (scratch port 4199, fake client, cwd = scratchpad, no WhatsApp session): no-origin 200; 5173 200 + ACAO echoed; evil GET/POST /logout/OPTIONS 403 no ACAO; `Origin: null` 403; 127.0.0.1 200, 192.168.0.108 ECONNREFUSED.
Gate output: the worker has no typecheck script. `bun build index.ts --target bun --outdir .../scratchpad/qa/worker-build` exits 1 on 3 PRE-EXISTING third-party resolution errors unrelated to this change (`@aws-sdk/client-s3` from unzipper, `typescript` from cosmiconfig — optional deps of whatsapp-web.js/puppeteer). Bundling our own code with deps external: `bun build index.ts --target bun --packages external --outdir .../scratchpad/qa/worker-build` → `index.js 19.63 KB (entry point)`, exit 0.

## QA-047 — Preferences re-evaluation no longer overwrites locationMatchPassed
Status: FIXED
Files: backend/src/services/profile.service.ts:47 (passesStrictLocation), backend/src/services/profile.service.ts:157, backend/src/services/profile.service.ts:172, backend/src/services/ai/jobAgent.ts:8 (SOFT_LOCATION_REASON_PREFIX)
Fix summary: the re-evaluation loop in updateProfilePreferences now only updates `status`; `locationMatchPassed` (the scorer's result) is never written. The effective location check is computed each time: PREFER → pass; STRICT → `locationMatchPassed && reason does not start with "Outside preferred cities"`. The second condition covers jobs that were SCORED while PREFER was active (the scorer stores passed=true + reason "Outside preferred cities (soft penalty applied)" — see jobAgent.evaluateLocationMatch), so PREFER→STRICT also returns those to SKIPPED. The reason text is now built from the exported constant so the two cannot drift. Scam / APPLIED / non-job rows are still excluded from re-evaluation (unchanged query).
Not changed / limitation: rows already corrupted by the old code (locationMatchPassed rewritten to true with a non-soft reason, e.g. an out-of-city job whose reason says `Onsite/Hybrid in "X" is outside preferred cities`) are NOT auto-restored — no data migration (the row says so). The soft-penalty overallScore (location score 35) is not recomputed.
How QA can verify (isolated stack, scratch DB): job with locationMatchPassed=0, overallScore=80, status SKIPPED, applyEmail set, isJobPosting=1, isSuspectedScam=0 →
- `curl -s -b cj.txt -X PUT -H 'content-type: application/json' --data '{"locationStrictness":"PREFER"}' http://localhost:4100/api/profile/preferences` → reevaluatedCount ≥1, job PENDING, DB `locationMatchPassed` still 0
- `--data '{"locationStrictness":"STRICT"}'` → reevaluatedCount ≥1, job back to SKIPPED
- Edge: `--data '{"locationStrictness":"PREFER","minMatchScore":90}'` → job (score 80) stays SKIPPED
- A job with locationMatchPassed=1 and locationMatchReason "Outside preferred cities (soft penalty applied)" → STRICT makes it SKIPPED.
Gate output: `$ tsc --noEmit` → exit 0

## QA-048 — Send guard: SKIPPED / scam / non-job jobs cannot be sent (server-side)
Status: FIXED
Files: backend/src/services/applications.service.ts:48 (assertJobSendable), backend/src/services/applications.service.ts:78
Fix summary: sendApplication checks the job right after ownership + applyEmail and BEFORE resolving the CV, the 30-day/daily guards or the provider: `isSuspectedScam` → 409 "Job is flagged as a suspected scam and cannot be sent"; `isJobPosting=false` → 409 "This post is not a job posting and cannot be sent"; status not PENDING/FAILED → 409 "Job is <STATUS> and cannot be sent (only PENDING or FAILED jobs can be sent)". FAILED stays allowed as a retry. No Application row and no job status change on any 409. Response shape stays `{ error }`.
How QA can verify (isolated :4100, no RESEND key; never with a real key): set a job SKIPPED + isSuspectedScam=1 + applyEmail →
- `curl -s -w ' %{http_code}\n' -b cj.txt -X POST -H 'content-type: application/json' --data '{"subject":"s","body":"b"}' http://localhost:4100/api/applications/<id>/send` → 409 scam message; Application count unchanged
- isSuspectedScam=0 + SKIPPED / APPLIED / PENDING_LINK / NEW → 409 "Job is <STATUS> ..."; isJobPosting=0 → 409
- PENDING or FAILED job → passes the guard (without a mail key it then stops at the mail-config check — after QA-057 that is 503 with no row)
Gate output: `$ tsc --noEmit` → exit 0

## QA-049 — Parallel sends: per-user in-process lock + per-job in-flight guard
Status: FIXED
Files: backend/src/services/applications.service.ts:26 (userSendChains/jobsInFlight), backend/src/services/applications.service.ts:29 (withUserSendLock), backend/src/services/applications.service.ts:100 (sendApplication wrapper), backend/src/services/applications.service.ts:49 (fetch env.RESEND_API_URL + 30 s timeout), backend/src/config/env.ts:33, backend/.env.example
Fix summary: sendApplication is now a wrapper: (1) if the same (user, jobId) is already queued or in flight → immediate 409 "This application is already being sent"; (2) otherwise the whole guard + send + record (`sendApplicationLocked`, the old body) runs inside a per-user promise chain, so one user's sends never interleave. Result: 5 parallel requests for one job → exactly 1 provider call, the other 4 get 409; parallel sends to different jobs run one after another, so the 30-day check and the 15/day cap see the previous send's SENT row (never above 15; a second job with the same recruiter email gets the 30-day 409). Provider fetch has a 30 s AbortSignal timeout so a hung provider cannot hold the lock forever. The lock is released on success and on error (verified the chain pattern with a scratch script: max 1 concurrent, no leaked map entries, an error in one step does not block the next).
New env key: `RESEND_API_URL` (z.string().url(), default `https://api.resend.com/emails`), used by sendViaResend — lets QA point sends at a local stub.
Assumption (documented in code): single API process. Multiple instances would need a DB-level lock (not done: needs a schema change, out of scope).
Not changed: the per-(user,email) lock is covered by per-user serialization + the existing 30-day guard, so no separate email lock was added.
How QA can verify (isolated :4100 restarted with `RESEND_API_KEY=dummy-test-key RESEND_API_URL=http://127.0.0.1:4300/emails`, a local stub that counts requests and answers 200 after ~1 s; NEVER a real key):
- PENDING job with applyEmail + active PDF resume: fire 5 parallel `curl -s -w ' %{http_code}\n' -b cj.txt -X POST -H 'content-type: application/json' --data '{"subject":"s","body":"b"}' http://localhost:4100/api/applications/<id>/send &` → one 201, four 409 ("This application is already being sent" or, if one arrives after the first finished, "Job is APPLIED ..."); stub counter = 1; exactly 1 SENT Application row.
- Two PENDING jobs with different emails sent in parallel → both 201, stub hits arrive one after another (not overlapping).
- Cap: with 14 SENT today, 3 parallel sends to 3 different PENDING jobs → 1×201, then 429 "Daily application cap (15) reached"; never more than 15 SENT.
Gate output: `$ tsc --noEmit` → exit 0

## QA-067 — Worker control API: DNS-rebinding guard (Host allowlist)
Status: FIXED
Files: whatsapp-worker/src/services/control-api.ts:14 (allowedHostNames), whatsapp-worker/src/services/control-api.ts:24 (isAllowedHost), whatsapp-worker/src/services/control-api.ts:52 (403 guard)
Fix summary: every request (before the Origin check and before any route, incl. OPTIONS) must carry a Host header of `localhost`, `127.0.0.1` or `[::1]` (bare or with the configured WORKER_PORT, case-insensitive); if WORKER_HOST is set to a specific address (not 0.0.0.0/::) that name is accepted too. Anything else → `403 {"error":"Host not allowed"}` with no CORS headers. A rebound page (Host `evil.example:4001`, no Origin) can no longer read /status or the QR. Normal dashboard calls (`http://localhost:4001`) and local curl are unchanged; shapes unchanged. No new env key.
How QA can verify (scratch harness on 4198 as before, or the isolated worker):
- `curl -s -w ' %{http_code}\n' -H 'Host: evil.example:4198' http://127.0.0.1:4198/status` → `{"error":"Host not allowed"} 403`
- `-H 'Host: 127.0.0.1:9999'` → 403 (wrong port); `-H 'Host: localhost:4198'` → 200
- `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4198/status` and `http://localhost:4198/status` → 200; with `Origin: http://localhost:5173` → 200 + ACAO; OPTIONS from 5173 → 204
- QA-046 checks still hold (evil Origin → 403).
My own run (port 4199, fake client): 127.0.0.1 200, localhost 200, Host evil.example:4199 403, Host 127.0.0.1:9999 403, Host localhost:4199 200, 5173 GET 200 / OPTIONS 204.
Gate output: worker has no typecheck; `bun build index.ts --target bun --packages external --outdir .../scratchpad/qa/worker-build` → `index.js 20.38 KB (entry point)`, exit 0 (full bundle without --packages external still fails only on the 3 pre-existing third-party resolution errors noted under QA-046).

## QA-057 — Missing mail config → 503 with no DB change; provider errors get a short client message
Status: FIXED
Files: backend/src/services/applications.service.ts:154 (503 config check), backend/src/services/applications.service.ts:51 (EmailProviderError), backend/src/services/applications.service.ts:84,89 (network / HTTP provider failures), backend/src/services/applications.service.ts:208 (short 502 message)
Fix summary: (1) Without `RESEND_API_KEY`, send now returns `503 {"error":"Email sending is not configured on the server"}` BEFORE the CV is resolved, before the 30-day/daily guards and before any record: no Application row, Job.status unchanged (stays PENDING). Order: 404 job → 400 no applyEmail → 409 QA-048 sendability → 503 config → CV → 30-day 409 → cap 429 → send. (The 404/409 job checks stay ahead of the 503 on purpose so QA-048 remains testable on a stack without a mail key.) (2) Real provider failures keep the FAILED Application (full `Resend error <status>: <body>` — truncated to 2000 chars — in `Application.error`) and Job FAILED, are logged, but the client only gets `502 "Email provider rejected the message (HTTP <status>)"`; network/timeout errors → `502 "Email provider could not be reached"`; any other failure → `502 "Email send failed"`.
Not changed: if the email is sent but the following DB write fails, the old catch still records a FAILED row (pre-existing; rare; would need a transaction/outbox design).
How QA can verify:
- No key (isolated :4100 default): PENDING job + applyEmail → `curl -s -w ' %{http_code}\n' -b cj.txt -X POST -H 'content-type: application/json' --data '{"subject":"s","body":"b"}' http://localhost:4100/api/applications/<id>/send` → `{"error":"Email sending is not configured on the server"} 503`; Application count unchanged; job still PENDING.
- With `RESEND_API_KEY=dummy-test-key RESEND_API_URL=http://127.0.0.1:4300/emails` and the stub answering 422 `{"message":"secret provider detail"}` → `502 {"error":"Email provider rejected the message (HTTP 422)"}`; the FAILED Application row's `error` holds `Resend error 422: {"message":"secret provider detail"}`; job FAILED. Stub 500 → `(HTTP 500)`. Stub not running (connection refused) → `502 "Email provider could not be reached"`.
Gate output: `$ tsc --noEmit` → exit 0

## QA-050 — Login timing no longer reveals which usernames exist
Status: FIXED
Files: backend/src/services/auth.service.ts:23 (dummyPasswordHash), backend/src/services/auth.service.ts:109 (verify for unknown user)
Fix summary: a dummy argon2id hash (random secret, Bun's default argon2id cost = same parameters registerUser uses) is created once at module load. When the username does not exist, loginUser still runs `Bun.password.verify(password, dummyHash)` and then fails with the same 401 "Invalid username or password". The 429 path (assertLoginAllowed) still runs before any hashing, so refusing a locked-out client stays cheap. Registration timing unchanged.
How QA can verify: timing loop on :4100, e.g.
`for i in 1 2 3 4 5; do curl -s -o /dev/null -w '%{http_code} %{time_total}\n' -X POST -H 'content-type: application/json' --data "{\"username\":\"nouser$RANDOM\",\"password\":\"wrongpass\"}" http://localhost:4100/api/auth/login; done` vs the same with an existing username + wrong password → both ~0.5-0.8 s (±20%), both 401 with the same body. (Use fresh usernames / mind the QA-051 per-IP bucket of 20 failures per 15 min — restart :4100 or wait between runs.)
My own run (3 unknown usernames on :4100): 401 in 0.81 s, 0.54 s, 0.63 s (was 6-9 ms per the row).
Gate output: `$ tsc --noEmit` → exit 0

## QA-051 — Auth rate limiting: per-IP login bucket, sign-up limit, TRUST_PROXY, sweep
Status: FIXED
Files: backend/src/lib/rate-limit.ts (new: createFixedWindowLimiter, sweepExpiredBuckets, 5-min unref'd sweep at :65), backend/src/services/auth.service.ts:53 (assertLoginAllowed, both buckets), backend/src/services/auth.service.ts:68 (register limit), backend/src/services/auth.service.ts:118, backend/src/modules/auth/auth.routes.ts:22 (passes req.ip), backend/src/config/env.ts:48 (TRUST_PROXY), backend/src/app.ts:20, backend/.env.example
Fix summary:
- Login: the existing 5 failures / 15 min per username+IP bucket stays; NEW per-IP bucket: 20 failures / 15 min regardless of username. Either one full → 429 "Too many failed login attempts. Try again later." + Retry-After (checked before any DB/hash work). A successful login clears only the username+IP bucket (logging into your own account does not reset the IP bucket).
- Register: NEW per-IP limit, 5 sign-up attempts / hour (counted after payload validation, before DB/argon2, so 409 "taken" attempts count too) → 429 "Too many sign-up attempts. Try again later." + Retry-After.
- `TRUST_PROXY` env → `app.set("trust proxy", …)`: default false; "true", a hop count ("1" recommended behind Render/Vercel), or an Express trust string ("loopback", subnets). Behind a proxy with it set, each client gets its own IP buckets, so one attacker can no longer lock every user out via the shared proxy IP.
- Sweep: lib/rate-limit removes expired buckets from all limiters every 5 min (timer unref'd so shutdown is unaffected); expired buckets are also dropped on read.
- Error shape unchanged: `{ error }` + `Retry-After` (already exposed via CORS).
New env key: `TRUST_PROXY` (default false) — in backend/.env.example.
Not changed: limits stay in-memory (single process; restart clears them). No CAPTCHA / account-level lockout.
How QA can verify (NOTE: these loops lock 127.0.0.1 on :4100 for 15 min / 1 h — run them last or restart :4100 afterwards):
- Spraying: `for i in $(seq 1 21); do curl -s -o /dev/null -w '%{http_code} ' -X POST -H 'content-type: application/json' --data "{\"username\":\"spray$i\",\"password\":\"wrongpass\"}" http://localhost:4100/api/auth/login; done` → twenty 401, then 429; `curl -s -D - ...` on the 21st shows `Retry-After`.
- Sign-ups: 6 registrations in a row with new usernames → five 201 (or 409), the 6th → 429 + Retry-After (~3600).
- Normal user: correct password from a fresh IP / after restart → 200.
- TRUST_PROXY: restart :4100 with `TRUST_PROXY=1`; requests with `-H 'X-Forwarded-For: 10.0.0.1'` vs `10.0.0.2` get separate buckets (5 wrong passwords for user X from .1 → 429 for .1 only; .2 still gets 401 and can log in). With the default (false) X-Forwarded-For is ignored.
Gate output: `$ tsc --noEmit` → exit 0 (limiter exercised with a scratch script: 3/100 ms → null,null,null then Retry-After 1; after the window sweep removed 1 bucket and the key is free again)

## QA-058 — Origin check (CSRF) for cookie-authenticated writes; CORS_ORIGIN may be a list
Status: FIXED
Files: backend/src/middlewares/cors.ts (new) :8 (allowedOrigins), :25 (cors), :54 (originCheck), backend/src/app.ts:36-37, backend/.env.example
Fix summary: new `originCheck` middleware (mounted globally, before body parsing and before every router): for POST/PUT/PATCH/DELETE, if an `Origin` header is present and is neither in the allowed list nor the API's own origin (Swagger UI at /api/docs) → `403 {"error":"Cross-site request blocked"}`, before any route/side effect (logout, reanalyze, send, …). No Origin header (curl, worker, server-to-server) → allowed. `POST /api/jobs/ingest` is exempt (x-api-key auth, not the cookie). Also covers login/register (login CSRF). `CORS_ORIGIN` now accepts a comma-separated list; the request Origin is echoed in `Access-Control-Allow-Origin` only when it is in the list, otherwise the first configured origin is sent (so a single value behaves exactly as before); `Vary: Origin` added. The CORS middleware moved from inline app.ts code into middlewares/cors.ts (same headers) and now runs before `express.json`, so 400/413 body-parser errors also carry CORS headers. GET/HEAD/OPTIONS are not blocked (reads are protected by CORS).
New env behaviour: `CORS_ORIGIN` may be a comma list (documented in backend/.env.example). No new key.
How QA can verify (NOTE: the isolated :4100 is configured with `CORS_ORIGIN=http://127.0.0.1:5174` — use exactly that origin as "allowed"):
- `curl -s -w ' %{http_code}\n' -X POST -H 'Origin: https://evil.example' -H 'content-type: text/plain' --data x -b cj.txt http://localhost:4100/api/auth/logout` → `{"error":"Cross-site request blocked"} 403`; session still valid (`GET /api/auth/me` 200)
- Same for `POST /api/resume/<id>/reanalyze` with evil Origin → 403, extraction status unchanged
- `-H 'Origin: http://127.0.0.1:5174'` → normal behaviour (logout 200 with cookie / 401 without); no Origin → normal behaviour
- `POST /api/jobs/ingest` with evil Origin → not blocked by the check (401 "Missing or invalid ingest key" without a key)
- Comma list: restart :4100 with `CORS_ORIGIN=http://127.0.0.1:5174,https://preview.example` → `curl -s -D - -o /dev/null -H 'Origin: https://preview.example' http://localhost:4100/api/health` shows `Access-Control-Allow-Origin: https://preview.example`; for an unknown Origin the header is the first entry.
My own run on :4100: evil POST /logout 403; allowed origin → 401 (no cookie); no Origin → 401; evil ingest → 401 (exempt); own origin http://localhost:4100 → 401; malformed JSON from the allowed origin → 400 with ACAO header.
Gate output: `$ tsc --noEmit` → exit 0

## QA-055 — Resume upload: only real PDFs, valid base64, no path in the stored filename
Status: FIXED
Files: backend/src/validation/resume.ts:4 (base64Schema), :11 (resumeUploadSchema), :17 (introVideoUploadSchema), backend/src/services/resume.service.ts:151 (displayFilename), :158 (assertPdfUpload), :169 (uploadResume check before any write), :402 (intro-video size checks), backend/src/modules/resume/resume.routes.ts:110 (intro-video via parseOrThrow)
Fix summary:
- Schema: `filename` trimmed 1-200 chars; `contentBase64` must be standard base64 (`^[A-Za-z0-9+/]+={0,2}$`, length multiple of 4 — what browser `btoa` sends) → otherwise 400 "...: contentBase64 — contentBase64 must be valid base64".
- Service (before mkdir / Cloudinary / index write / profile update): decoded size must be 1 byte..10 MB → else 400 "Resume file must be between 1 byte and 10 MB"; must start with `%PDF-` → else 400 "Only PDF files are accepted". So exe/png/garbage never reaches the index and the active resume is unchanged.
- Filename: the stored/returned `filename` is now the client name with any path segments (`/` or `\`) and control characters removed (`../../evil.exe` → `evil.exe`; empty/`.`/`..` → `resume.pdf`); `storedName` stays the existing `[a-zA-Z0-9._-]` sanitized form.
- Intro video (`POST /:id/intro-video`): same base64 schema via parseOrThrow (error text keeps "contentBase64 is required" as prefix), empty → 400 "Intro video is empty", > 50 MB → 413 (was a plain Error → 500). Content type of videos is not sniffed (Cloudinary validates video).
Note: the express JSON limit is 10 MB, so a base64 body for a PDF above ~7.5 MB already gets 413 "Request body too large" (QA-053) before reaching these checks; both are client errors.
How QA can verify (cookie session on :4100):
- `curl -s -w ' %{http_code}\n' -b cj.txt -X POST -H 'content-type: application/json' --data "{\"filename\":\"../../evil.exe\",\"contentBase64\":\"$(printf 'MZ not a pdf' | base64)\"}" http://localhost:4100/api/resume` → `{"error":"Only PDF files are accepted"} 400`; `GET /api/resume` unchanged (same active resume)
- `--data '{"filename":"a.pdf","contentBase64":"!!!notbase64!!!"}'` → 400 "...contentBase64 must be valid base64"
- PNG bytes base64 → 400 "Only PDF files are accepted"; empty decoded file (`"contentBase64":"===="`→ fails regex) → 400
- Real PDF named `../My CV.pdf` → 201, returned `filename` = `My CV.pdf`, becomes active
- `POST /api/resume/<id>/intro-video` with `{"contentBase64":"!!!"}` → 400
My own run (direct service/schema calls from a scratch dir): notbase64 → 400, 201-char filename → 400, "MZ not a pdf" and PNG header → 400 "Only PDF files are accepted", and no user resume dir was created.
Gate output: `$ tsc --noEmit` → exit 0

## QA-056 — Resume id is honoured (404) and the active resume's skills drive scoring
Status: FIXED
Files: backend/src/services/resume.service.ts:135 (syncActiveResumeSkills), :223 (upload), :262 (getResumeStatus 404), :283 (updateResumeProfile 404), :386 (activateResume, now async), :416 (deleteResume of the active one), backend/src/modules/resume/resume.routes.ts:94 (await activateResume)
Fix summary:
- `GET /api/resume/:id/status` and `PATCH /api/resume/:id/profile` → `404 {"error":"Resume not found"}` when the id is not one of the user's resumes (was 200 / wrote the profile).
- Scoring reads `UserProfile.extractedSkillsJson` (jobParser via getProfilePreferences). It is now synced to the ACTIVE resume's skills whenever the active resume changes: `PATCH /:id/active` → the activated resume's skills; deleting the active resume → the next active resume's skills, or `[]` when none is left; upload → the new resume's fallback (PDF text) skills immediately (the analysis agent then overwrites with confirmed skills as before). Response shapes unchanged (`activateResume` just became async).
Not changed (documented): the Gemini analysis (introSummary, experiences, …) stays per account and is shown only on the active resume (withAnalysis); `/status` of an existing inactive resume still reports the account's extraction status. Activating another resume while an analysis is still running lets that analysis write its confirmed skills when it finishes (pre-existing agent behaviour). Already-stale profiles are fixed on the next activate/delete/upload.
How QA can verify (cookie session, two uploaded PDFs A (active) and B with different skills, e.g. set via `PATCH /api/resume/<id>/skills`):
- `curl -s -w ' %{http_code}\n' -b cj.txt http://localhost:4100/api/resume/doesnotexist/status` → `{"error":"Resume not found"} 404`
- `curl -s -w ' %{http_code}\n' -b cj.txt -X PATCH -H 'content-type: application/json' --data '{"introSummary":"x"}' http://localhost:4100/api/resume/doesnotexist/profile` → 404, profile unchanged
- `PATCH /api/resume/<B>/active` (with the allowed Origin or no Origin) → `GET /api/profile/preferences` `extractedSkills` = B's skills (normalized)
- `DELETE /api/resume/<B>` (active) → extractedSkills = the new active resume's skills; delete the last resume → `extractedSkills: []`
Gate output: `$ tsc --noEmit` → exit 0

## QA-060 — Payload length caps + imageMimeType allowlist
Status: FIXED
Files: backend/src/validation/job.ts:5-14 (caps + imageMimeTypeSchema), :40 (simulateJobSchema), :47 (ingestSchema), backend/src/validation/application.ts:9-10, backend/src/validation/resume.ts:35
Fix summary (all → 400 via parseOrThrow with the field named, QA-054 format):
- ingest + simulate: `rawText` ≤ 20,000 chars; ingest `sourceRef` / `sourcePlatform` / `sourceSubType` / `sourceName` ≤ 200; `imageBase64` ≤ 8,388,608 chars (~6 MB image; JSON body limit is 10 MB); `imageMimeType` ∈ image/jpeg | image/png | image/webp | image/gif.
- send: `subject` ≤ 300, `body` ≤ 20,000.
- resume profile: `introSummary` ≤ 5,000.
- jobs list `search` ≤ 200 (already done in QA-052).
- Exactly-at-limit values are accepted. No schema was made `.strict()` (register still accepts and ignores `email`, QA-039; unknown keys are stripped as before).
Risk to note: the WhatsApp worker forwards any `image/*` mimetype; an image with another type (e.g. image/heic) now makes that ingest a 400, which the worker treats as terminal (no retry loop) — that post is dropped. WhatsApp images are normally image/jpeg (stickers image/webp). Say if heic/heif should be added.
How QA can verify:
- `curl -s -w ' %{http_code}\n' -X POST -H 'content-type: application/json' -H 'x-api-key: <personal ingest key>' --data "{\"source\":\"WHATSAPP\",\"rawText\":\"$(head -c 20001 /dev/zero | tr '\0' a)\"}" http://localhost:4100/api/jobs/ingest` → 400 `Invalid job payload: rawText — rawText must be at most 20000 characters`; 20,000 chars → accepted (normal ingest result)
- `imageMimeType":"image/heic"` (or `text/html` on /api/jobs/simulate) → 400 naming the allowed types; `sourceRef` of 201 chars → 400
- `POST /api/applications/<id>/send` with a 301-char subject or 20,001-char body → 400 (before any job lookup)
- `PATCH /api/resume/<id>/profile` with a 5,001-char introSummary → 400
- `POST /api/auth/register {"username":"...","password":"...","email":"a@b.c"}` still validates (email ignored)
My own run (direct schema calls): every case above behaves as listed.
Gate output: `$ tsc --noEmit` → exit 0

## QA-061 — GET /api/jobs stats use the same noise filter as the list
Status: FIXED
Files: backend/src/services/jobs.service.ts:144 (shared `base` filter), backend/src/services/jobs.service.ts:174-177 (stat counts)
Fix summary: listJobs builds one `base` filter (userId + — when hideNoise is on — `isJobPosting: true` and the three `NOT` noise conditions). The list `where` is `base` + status (+ search), and `stats.total/pending/applied/skipped` count `base` (+ that status). With hideNoise on, unscored untitled rows hidden from the list are no longer counted; with `hideNoise=false` everything is counted as before.
Not changed (intended): stats still ignore the active status filter and the search text (they describe the whole visible feed, as before).
How QA can verify (no AI key → ingested jobs stay NEW/untitled): ingest 3 jobs with your personal key, then
- `curl -s -b cj.txt http://localhost:4100/api/jobs | jq '{total, stats}'` → `total: 0` and `stats.total: 0` (was 3)
- `curl -s -b cj.txt 'http://localhost:4100/api/jobs?hideNoise=false' | jq '{total, stats}'` → total 3, stats.total 3
Gate output: `$ tsc --noEmit` → exit 0

## QA-062 — Hardening: security headers, expired-session purge, same-password change, PDF filename
Status: FIXED
Files: backend/src/app.ts:22-27 (headers), backend/src/services/auth.service.ts:120 (purge on login), :169 (purgeExpiredSessions), :185 (same password), backend/src/server.ts:14 (hourly purge timer), backend/src/modules/resume/resume.routes.ts:31 (contentDisposition), :61
Fix summary:
1) Every response now has `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` (plain middleware, no new dependency; set before CORS so it is on 4xx/5xx and OPTIONS too).
2) On every successful login the user's expired Session rows are deleted; server.ts also runs `purgeExpiredSessions()` (all users) every hour (timer unref'd, failures only logged).
3) `POST /api/auth/change-password` with `newPassword === currentPassword` → 400 "New password must be different from the current password" (checked before any DB/argon2 work; sessions untouched).
4) `GET /api/resume/:id/file` sends `Content-Disposition: inline; filename="My CV.pdf"; filename*=UTF-8''My%20CV.pdf` — ASCII fallback (non-ASCII, `"` and `\` → `_`) + RFC 5987 exact name. Was `filename="My%20CV.pdf"`.
Not changed: no CSP/HSTS (HSTS belongs on the HTTPS proxy; a CSP would need tuning for Swagger UI).
How QA can verify:
- `curl -s -D - -o /dev/null http://localhost:4100/api/health` (and any 401/404) → the three headers present
- Session purge: in the scratch DB set one of the user's Session rows `expiresAt` to the past, log in → that row is gone; (hourly timer: code review, server.ts:14)
- `curl -s -w ' %{http_code}\n' -b cj.txt -X POST -H 'content-type: application/json' --data '{"currentPassword":"<pw>","newPassword":"<pw>"}' http://localhost:4100/api/auth/change-password` → 400 "New password must be different from the current password"; other sessions still valid
- Upload a PDF named `My CV.pdf`, then `curl -s -D - -o /dev/null -b cj.txt http://localhost:4100/api/resume/<id>/file | grep -i content-disposition` → `inline; filename="My CV.pdf"; filename*=UTF-8''My%20CV.pdf`
My own run: :4100 /api/health shows all three headers; contentDisposition("Résumé \"x\".pdf") → `inline; filename="R_sum_ _x_.pdf"; filename*=UTF-8''R%C3%A9sum%C3%A9%20%22x%22.pdf`.
Gate output: `$ tsc --noEmit` → exit 0

