# Backend hardening 2026-12-04 — QA verification (QA-046..QA-062)
Date: 2026-12-04
Verifier: qa agent (real-time loop while backend fixes land in worktree `.claude/worktrees/qa-046-fixes`)

## Isolated stack (never :4000 / :4001 / :5173)

- Backend: worktree code, `bun --watch backend/src/server.ts`, port **4100**, cwd = scratch dir, `DATABASE_URL=file:<scratch>/qa2.db` (fresh DB from `backend/prisma/migrations/*/migration.sql`), random `INGEST_KEY_SECRET`, no AI / Cloudinary keys, no real Resend key (only `dummy-test-key` against a local stub on :4300 for QA-049/057).
- Frontend: `vite preview` of a prebuilt dist (VITE_API_URL=http://localhost:4100) on **5174**.
- Worker (QA-046 only): scratch harness that imports `startControlApi` with a fake `{}` client on **4198**; `/logout` and `/refresh` never called.
- Seed via API: 2 accounts (credentials in scratch `qa-accounts.txt`, not here), 8 ingested jobs (6 user 1, 2 user 2), one tiny `%PDF-1.4` resume each. Scored fields set with sqlite3 on the scratch DB: job 1/2/6 PENDING, job 3 SKIPPED, job 4 suspected scam, job 5 out-of-city (`locationMatchPassed=0`), jobs 7/8 user 2 PENDING.

## Summary

| Row | Final status | One-line evidence |
|-----|--------------|-------------------|
| QA-046 | Verified | Harness: binds 127.0.0.1 (LAN refused), evil/null Origin → 403 before any handler, 5173 echoed, preflight 204 |
| QA-047 | Verified | PREFER→STRICT returns out-of-city + soft-scored jobs to SKIPPED; locationMatchPassed never rewritten |
| QA-048 | Verified | SKIPPED/scam/APPLIED/NEW/PENDING_LINK/non-job → 409, 0 rows, 0 stub hits; FAILED retry + PENDING → 201 |
| QA-049 | Verified | 5 parallel same job → 1 send + 4×409; at 14/15 five jobs → 1×201 + 4×429; same recruiter → 1 send |
| QA-050 | Verified | unknown user 0.647 s vs wrong password 0.591 s mean (was 7 ms vs 720 ms), identical 401 body |
| QA-051 | Verified | 20 IP failures → 429 + Retry-After; 5 sign-ups/h → 429; TRUST_PROXY=1 separate XFF buckets, default ignores XFF |
| QA-052 | Verified | bad page/limit/status/id/simulate/profile inputs → 400 with Zod reason; valid requests unchanged |
| QA-053 | Verified | malformed JSON 400, 11 MB 413, forced Prisma error → 500 "Internal server error" + requestId only |
| QA-054 | Verified | `error` = route message + first Zod issue, `issues[]` additive; UI register shows it |
| QA-055 | Verified | exe/png/%PDX/bad base64 → 400, list/active/disk unchanged; "../My CV.pdf" → "My CV.pdf" |
| QA-056 | Verified | bogus + other-user resume id → 404 on all 9 id routes; extractedSkills follows active resume |
| QA-057 | Verified | no key → 503, 0 rows, job PENDING; provider 422/500/down/timeout → short 502, detail only in DB |
| QA-058 | Verified | cross-site/null Origin writes → 403 before side effects; ingest exempt; CORS list echo; CORS on 400/413 |
| QA-059 | Discussion (not in fix scope) | not touched by backend; schema decision pending |
| QA-060 | Verified | rawText/source*/image/mime/subject/body/introSummary caps → 400; exactly-at-limit accepted |
| QA-061 | Verified | stats.total == list total under hideNoise (2/2; was noise-counted) |
| QA-062 | Verified | 3 security headers on all responses; expired sessions purged on login; same password 400; RFC 5987 filename |
| QA-067 (new, BE) | Verified | Host evil/rebinding names → 403; loopback Host 200; QA-046 checks intact |

New rows raised by QA this run: QA-067 (Backend, LOW, Verified), QA-068 / QA-069 / QA-070 / QA-071 (Frontend, Open).

## Verdict
PASS WITH WARNINGS — all backend rows QA-046..QA-058, QA-060..QA-062 and QA-067 Verified on the isolated stack; QA-059 stays in Discussion.
Warnings (INFO, not blocking): worker drops >20k-char WhatsApp posts / heic images after QA-060 (no truncation); TRUST_PROXY must be set behind a proxy; route-message prefixes ("filename and contentBase64 are required:", "subject and body are required:") read oddly for length/base64 errors.
Frontend follow-ups now visible because the backend returns real reasons: QA-068 (send lock ≠ server rule), QA-069 (wrong "below threshold" text), QA-070 (strictness enums → every strictness save 400), QA-071 (error text dropped / error shown as empty feed). QA-037 crash after a successful Settings save still reproduces.
Not exercised: real Resend / Gemini / Cloudinary / WhatsApp (stub + fake client only), hourly session purge and 5-min bucket sweep timers (code review), multi-process deployment (in-memory locks/limits documented as single-process).


## QA-053 — attempt 1 (2026-12-04 ~20:50) → VERIFIED
Code read: `git diff -- backend/src/middlewares/error-handler.ts` — `bodyParserError()` maps `entity.parse.failed`→400, `entity.too.large`→413, other 4xx with `expose` → that status; unknown errors → `{error:"Internal server error", requestId}` in every env, full error only in the log.
```
POST /api/auth/login --data '{"username":"x'                     → {"error":"Malformed JSON body"} [400]
POST /api/auth/login --data-binary @11MB.txt (json)               → {"error":"Request body too large"} [413]
POST /api/auth/login (content-type json, no body)                 → 400 "Invalid login payload: Invalid input: expected object, received undefined"
POST /api/auth/login --data ''                                    → 400 (username/password issues)
POST /api/auth/login --data 'null' / '"str"'                      → {"error":"Malformed JSON body"} [400]
POST /api/auth/login -H content-type:text/plain --data hello      → 400 validation (body undefined)
POST /api/auth/login -H content-encoding:gzip --data '{"a":1}'    → {"error":"incorrect header check"} [400]
POST /api/auth/login json; charset=utf-16                          → {"error":"Malformed JSON body"} [400]
Forced unknown 500 (python holds BEGIN EXCLUSIVE on scratch qa2.db, then POST /api/jobs/ingest):
                                                                   → {"error":"Internal server error","requestId":1} [500]
  log only: ERROR [http] unhandled error  "Invalid `prisma.user.findUnique()` invocation in .../ingest-key.service.ts:40:34 ... Operation has timed out"
Log levels for all the 4xx above: 23 WARN / 24 INFO / 0 ERROR (backend2.out).
```
Regression (`regress.sh`): login 200, me 200, jobs list 200 (total 6), job detail 200, ingest 201, bad ingest key 401, resume upload 201, resume list 200, prefs get/put 200, applications 200, unauth 401.
Note (INFO, not blocking): gzip error text "incorrect header check" is zlib's own `expose`d message — harmless, but not as friendly as the others.

## QA-054 — attempt 1 (2026-12-04 ~20:50) → VERIFIED
Code read: `git diff -- backend/src/validation/parse.ts` — safeParse; `error` = "<route message>: <path> — <first zod message>", additive `issues[]`.
```
POST /api/auth/register {"username":"ab","password":"1234567"}
  → 400 {"error":"Invalid registration payload: username — Username must be at least 3 characters","issues":[{"path":"username",...},{"path":"password","message":"Password must be at least 8 characters"}]}
POST /api/auth/register {"username":"validname","password":"1234567"}
  → 400 {"error":"Invalid registration payload: password — Password must be at least 8 characters", issues:[1]}
POST /api/auth/register {"username":"bad name!","password":"12345678"}
  → 400 "... username — Username may only contain letters, numbers, dot, underscore or dash"
POST /api/auth/login []  → 400 "Invalid login payload: Invalid input: expected object, received array", issues path ""
PUT /api/profile/preferences {"minMatchScore":500} (cookie) → 400 "Invalid preferences payload: minMatchScore — Too big: expected number to be <=95"
sqlite: User count stays 2 (no account created by the bad registrations)
```
`error` is still a string → frontend `data.error` contract unchanged. Regression as in QA-053.

## QA-052 — attempt 1 (2026-12-04 ~20:53) → VERIFIED
Code read: `git diff -- backend/src/validation/job.ts backend/src/validation/application.ts backend/src/modules/jobs/jobs.routes.ts` — `idParamSchema` (`/^\d{1,10}$/` + 1..2147483647), `listJobsQuerySchema` (z.enum(JobStatus) | "ALL"), `simulateJobSchema`, `updateResumeProfileSchema`; all via parseOrThrow.
```
GET /api/jobs?page=abc            → 400 "Invalid jobs query: page — Invalid input: expected number, received NaN"
?limit=abc / ?limit=0 / ?limit=51 → 400 each;  ?limit=50 → 200 (6 items)
?status=constructor|toString|__proto__|pending → 400 "status must be one of ALL, NEW, SKIPPED, PENDING, PENDING_LINK, APPLIED, FAILED"
?status=ALL → 200 (6) ; ?status=PENDING → 200 (4) ; ?page=999 → 200 items=0 total=6
?page=0 / -1 / 1.5 → 400 ; ?hideNoise=false → 200 (8) ; ?hideNoise=yes → 400
?search=<201 chars> → 400 ; <200 chars> → 200 ; ?page=1&page=2 → 400 ; ?status[]=PENDING → 200 (key ignored)
GET /api/jobs/1 → 200 ; /0 /-1 /1e3 /%201 /1abc /2147483648 /99999999999999999999 → 400 ; /2147483647 → 404 ; /7 (other user's job) → 404
POST /api/jobs/simulate {"rawText":123} → 400 "Invalid simulate payload: rawText — Invalid input: expected string, received number"
POST /api/jobs/simulate {"rawText":"valid text"} → 503 "AI scoring is not configured ..." (unchanged QA-042 behaviour, no AI key)
PATCH /api/resume/<active id>/profile {"experiences":{"a":1},"introSummary":12345} → 400 (introSummary + experiences issues)
PATCH same with valid body (+ extra primaryRole/yearsOfExperience keys) → 200 {"introSummary":"QA intro",...,"confirmedSkills":["React","TypeScript"]}
PATCH confirmedSkills ["x"*81] → 400 "confirmedSkills.0 — Too big: expected string to have <=80 characters"
POST /api/applications/1abc|0|99999999999999999999/send → 400 "Invalid jobId: ..." ; Application rows: 0
```
No response contained a Prisma message or file path. Frontend contract check: `frontend/src/pages/jobs-page.tsx:70` sends limit 12, status only when not ALL, search trimmed — all within the new bounds.
Note (INFO): `z.coerce.number()` still accepts `?page=1e3` / `?page=0x10`; harmless.

## QA-046 — attempt 1 (2026-12-04 ~20:55) → VERIFIED
Real worker NOT started. Harness (scratch `harness/worker-harness.ts`) imports `startControlApi` from `whatsapp-worker/src/services/control-api.ts` and calls it with `{}`; `env -i ... WORKER_PORT=4198`, cwd = scratch. `/logout` and `/refresh` never called.
Code read: `git diff -- whatsapp-worker/src/services/control-api.ts whatsapp-worker/src/config/env.ts whatsapp-worker/.env.example` — `hostname: WORKER_HOST` (default 127.0.0.1), allowlist `WORKER_CORS_ORIGINS` (default http://localhost:5173, trimmed, trailing slash stripped), Origin present + not allowed → 403 before OPTIONS / any route; `Vary: Origin`; .env.example documents both keys.
```
ss -ltn | grep 4198            → LISTEN 0 512 127.0.0.1:4198 0.0.0.0:*
curl http://192.168.0.108:4198/status (LAN IP) → connection refused (curl exit 7)
GET /status (no Origin)                         200  no ACAO   body {"connected":false,"qr":null,...}
GET /status Origin http://localhost:5173        200  ACAO=http://localhost:5173
GET /status Origin https://evil.example         403  no ACAO   {"error":"Origin not allowed"}
GET /status Origin null                         403
GET /status Origin http://localhost:5173/       403   (exact match)
GET /status Origin http://LOCALHOST:5173        403   (exact match)
OPTIONS /channels Origin 5173 (preflight)       204  ACAO=http://localhost:5173
OPTIONS /channels Origin evil                   403
POST /channels Origin evil (json)               403  {"error":"Origin not allowed"}
POST /channels Origin evil (text/plain no-cors) 403
DELETE /channels/x Origin evil                  403
POST /channels/add Origin evil                  403
scratch selected_jids.json after all of the above → does not exist (no handler ran)
Custom env WORKER_CORS_ORIGINS=" http://localhost:5174/ ,https://app.example.test":
  Origin http://localhost:5174 → 200 ACAO echoed ; https://app.example.test → 200 ACAO echoed ; http://localhost:5173 → 403
Gate: `bun build index.ts --target bun --outdir …` fails on a pre-existing dependency resolve (cosmiconfig → "typescript", node_modules is the main checkout's) — unrelated to this diff;
      `bun build index.ts --target bun --packages external --outdir <scratch>/bundle46` → index.js 19.63 KB, exit 0. Harness killed (port 4198 free).
```
Residual risk (LOW, proactive, not blocking — fix list items 1-3 are all met): DNS rebinding. A same-origin `fetch('/status')` from a rebound hostname sends no Origin header, so it passes:
`curl -H 'Host: evil.example:4198' http://127.0.0.1:4198/status` → 200 with the status body (would include `qr`). Suggested fix: also require the Host header to be `127.0.0.1:<port>` / `localhost:<port>` (403 otherwise). Logged as a new sheet row (see end of file).

## QA-048 — attempt 1 (2026-12-04 ~20:56) → VERIFIED
Setup: backend restarted with `RESEND_API_KEY=dummy-test-key RESEND_API_URL=http://localhost:4300/emails`; :4300 is a local python stub (logs each hit, 2 s delay, 200 `{"id":"stub-N"}`). No real provider contacted.
Code read: `assertJobSendable()` in `backend/src/services/applications.service.ts`, called right after ownership + applyEmail, before CV / guards / provider (inside the per-user lock, so the job row is re-read per request).
```
before: Application rows 0, stub hits 0
POST /api/applications/11/send (SKIPPED + scam)      → 409 {"error":"Job is flagged as a suspected scam and cannot be sent"}
POST /3  (SKIPPED)                                   → 409 "Job is SKIPPED and cannot be sent (only PENDING or FAILED jobs can be sent)"
POST /4  (PENDING + scam)                            → 409 scam message
POST /12 (APPLIED)                                   → 409 "Job is APPLIED ..."
POST /13 (NEW)                                       → 409 "Job is NEW ..."
POST /14 (PENDING_LINK)                              → 409 "Job is PENDING_LINK ..."
POST /15 (PENDING, isJobPosting=0)                   → 409 "This post is not a job posting and cannot be sent"
POST /7  (other user's job)                          → 404 "Job not found"
after refusals: Application rows 0, stub hits 0, job statuses unchanged (3 SKIPPED, 4 PENDING, 11 SKIPPED, 12 APPLIED, 13 NEW, 14 PENDING_LINK, 15 PENDING)
POST /16 (FAILED → retry)                            → 201 application SENT, job → APPLIED, stub hit#1 (attachments=1)
POST /17 (PENDING)                                   → 201 application SENT, job → APPLIED, stub hit#2
```

## QA-047 — attempt 1 (2026-12-04 ~20:57) → VERIFIED
Code read: `git diff -- backend/src/services/profile.service.ts` — re-evaluation writes only `status`; `passesStrictLocation()` = stored `locationMatchPassed` AND reason not starting with `SOFT_LOCATION_REASON_PREFIX` ("Outside preferred cities", exported from jobAgent.ts:8 and used at :80).
Jobs: 5 = out-of-city (`locationMatchPassed=0`, score 80, SKIPPED); 18 = soft-scored (`lmp=1`, reason "Outside preferred cities (soft penalty applied)", score 80); 4 = scam PENDING; 12 = APPLIED.
```
initial                                   4:PENDING/lmp=1 5:SKIPPED/lmp=0 12:APPLIED/lmp=1 18:PENDING/lmp=1
PUT {"locationStrictness":"STRICT","minMatchScore":60} → reeval 2 ; 18 → SKIPPED (soft reason = strict fail)
PUT {"locationStrictness":"PREFER"}                     → reeval 2 ; 5 → PENDING, lmp still 0 ; 18 → PENDING
PUT {"locationStrictness":"STRICT"}                     → reeval 2 ; 5 → SKIPPED, 18 → SKIPPED   (original bug: stayed PENDING, reeval 0)
PUT {"locationStrictness":"PREFER","minMatchScore":90}  → 5 and 18 (score 80) stay SKIPPED
PUT {"locationStrictness":"PREFER","minMatchScore":60}  → 5, 18 → PENDING
PUT {"locationStrictness":"STRICT","minMatchScore":60}  → 5, 18 → SKIPPED
Scam job 4 and APPLIED job 12 untouched throughout; lmp of job 5 never rewritten (0 throughout).
```
Regression (`regress.sh`): all 200/201/401 as expected.
Known limitation (from dev notes, accepted by the row): rows already corrupted by the old code are not auto-restored.

## QA-049 — attempt 1 (2026-12-04 ~21:05) → VERIFIED
Setup: backend env `RESEND_API_KEY=dummy-test-key RESEND_API_URL=http://localhost:4300/emails`; local python stub on 127.0.0.1:4300 sleeps 2 s per hit and logs each hit (`stub/hits.log`). Counts = Application rows + stub hits before/after.
Code read: `sendApplication()` → per-(user,job) `jobsInFlight` set (immediate 409) → `withUserSendLock()` promise chain around the old guard+send+record (`sendApplicationLocked`); provider fetch has `AbortSignal.timeout(30_000)`; single-process assumption documented in code.
(An earlier pre-run at 20:58 was void: the dev saved applications.service.ts mid-request and `--watch` restarted the process — curl 000, 1 stub hit, no row. Not counted.)
```
T1  5 parallel POST /api/applications/1/send (PENDING, user 1)
    4 × 409 {"error":"This application is already being sent"} (t≈0.36 s) + 1 × 201 SENT (t≈2.39 s)
    → Application +1, stub hits +1, job 1 APPLIED; a later re-send → 409 "Job is APPLIED ..."
T2  user 1 at 14 SENT today (11 prefilled SENT rows in scratch DB + 3 real), 5 parallel sends to 5 different PENDING jobs (2,6,9,10,19; distinct emails)
    1 × 201 (job 10) + 4 × 429 {"error":"Daily application cap (15) reached"}
    → Application +1, stub hits +1, SENT today = 15 (never above), jobs 2/6/9/19 stay PENDING
T3  user 2, two different jobs (7, 8) with the SAME recruiter email, parallel
    1 × 201 (job 7) + 1 × 409 "Already applied to this email within 30 days" → Application +1, stub +1
T4  user 3 double-click (2 parallel) on job 20 → 1 × 201, 1 × 409 "already being sent" → Application +1, stub +1
```
Lock release after a provider error is covered under QA-057 below.

## QA-057 — attempt 1 (2026-12-04 ~21:08) → VERIFIED
Code read: 503 config check after the QA-048 sendability check and before CV / 30-day / cap / record; `EmailProviderError` with a short `clientMessage`; full provider text (≤2000 chars) only in `Application.error` + log.
```
Backend restarted WITHOUT RESEND_API_KEY:
  POST /send job 25 (user 3, PENDING)                   → 503 {"error":"Email sending is not configured on the server"}
  POST /send job 2  (user 1, daily cap already 15)      → 503 (config check precedes the cap)
  POST /send job 8  (user 2, same email already SENT)   → 503 (precedes the 30-day guard)
  POST /send job 22 (scam)                              → 409 scam message (QA-048 stays ahead of 503)
  → Application +0, stub hits +0, jobs 2 / 8 / 25 still PENDING
Backend restarted WITH RESEND_API_KEY=dummy-test-key, RESEND_API_URL=http://localhost:4300/emails:
  stub 422 → job 25 → 502 {"error":"Email provider rejected the message (HTTP 422)"}; row FAILED, error "Resend error 422: {"message": "stub provider rejected: invalid from domain", ...}"
  stub 200 immediately after → job 26 → 201 SENT   (lock released after the error)
  stub 500 → job 27 → 502 "Email provider rejected the message (HTTP 500)"; row FAILED, job FAILED
  stub down → job 28 → 502 {"error":"Email provider could not be reached"}; row error "Resend request failed: TypeError: ECONNREFUSED ..."
  FAILED retry job 25 with stub 200 → 201 SENT, job APPLIED
  stub delay 35 s → job 29 → 502 "Email provider could not be reached" at t=30.04 s (row error "TimeoutError: The operation timed out");
     job 28 sent 1 s later waited on the per-user lock and reached the stub ≈30 s later (stub hit#2) → lock released after the timeout.
     (Its HTTP reply was lost: the dev saved jobs.service.ts at 21:08:07 and --watch restarted the process mid-request; not a product defect.)
```
No provider body reached the client in any case.

## QA-067 — attempt 1 (2026-12-04 ~21:11) → VERIFIED
Same scratch harness as QA-046 (fake `{}` client, WORKER_PORT=4198, default host/origins; `/logout` and `/refresh` never called). Code read: `allowedHostNames` {localhost, 127.0.0.1, [::1]} (+ explicit WORKER_HOST), bare or `:WORKER_PORT`, case-insensitive; Host check runs before the Origin check and before OPTIONS.
```
Host evil.example:4198 / evil.example / 127.0.0.1:9999        → 403 {"error":"Host not allowed"} (no ACAO)
Host localhost.evil.example:4198 / 127.0.0.1.nip.io:4198 / localhost:4198@evil → 403
Host localhost:4198 / LOCALHOST:4198 / localhost / [::1]:4198 → 200
http://127.0.0.1:4198/status and http://localhost:4198/status (no Origin) → 200
Origin http://localhost:5173 → 200 + ACAO ; OPTIONS from 5173 → 204 + ACAO
OPTIONS with Host evil + Origin 5173 → 403 Host not allowed
POST /channels Origin evil → 403 Origin not allowed (QA-046 intact) ; POST /channels Host evil, no Origin → 403 Host not allowed
scratch selected_jids.json → never created ; harness killed (4198 free)
bun build index.ts --target bun --packages external → exit 0
```

## QA-058 — attempt 1 (2026-12-04 ~21:14) → VERIFIED
Code read: `backend/src/middlewares/cors.ts` (`cors` echo-if-listed else first origin + `Vary: Origin`; `originCheck` for POST/PUT/PATCH/DELETE: Origin present and not listed and not the API's own origin → 403; no Origin → allowed; `POST /api/jobs/ingest` exempt); `app.ts:43-45` mounts both before `express.json`.
Backend CORS_ORIGIN=http://127.0.0.1:5174 (allowed origin).
```
POST /api/auth/logout  Origin evil, text/plain, cookie → 403 {"error":"Cross-site request blocked"} ; GET /api/auth/me afterwards → 200 (session alive)
POST /api/auth/logout  Origin null                    → 403
POST /api/resume/<id>/reanalyze Origin evil           → 403
POST /api/applications/6/send Origin evil             → 403
PUT /api/profile/preferences {"minMatchScore":90} evil → 403 (DB minMatchScore stays 60)
DELETE /api/resume/<id> evil / PATCH /:id/active evil  → 403 (3 resumes, same active)
POST /api/auth/change-password evil                    → 403
POST /api/auth/login evil (login CSRF) / register evil → 403 (no "csrfuser" row)
POST /api/jobs/ingest Origin evil + valid x-api-key    → 201 (exempt) ; without key → 401
GET /api/jobs Origin evil                              → 200 but ACAO = http://127.0.0.1:5174 (browser cannot read)
PUT prefs Origin http://127.0.0.1:5174 / Origin http://localhost:4100 (own, Swagger) / no Origin → 200
POST logout Origin 127.0.0.1:5174 with cookie → 200, me → 401 ; without cookie → 401
CORS_ORIGIN="http://127.0.0.1:5174, https://preview.example.test/" (restart):
  Origin preview → ACAO https://preview.example.test ; Origin 5174 → ACAO 5174 ; Origin evil → ACAO 5174 ; PUT from preview → 200
  malformed JSON from 5174 → 400 with ACAO ; 11 MB from 5174 → 413 with ACAO ; OPTIONS → 204 with ACAO
Browser (frontend on 127.0.0.1:5174): login, register, prefs PUT, send all pass the Origin check (200/201/400/409 from the routes, never 403).
```
Side finding while testing in the browser (not caused by this row): QA-070 (frontend strictness enums lowercase → 400), logged as a new Frontend row.

## QA-055 — attempt 1 (2026-12-04 ~21:18) → VERIFIED
Code read: `base64Schema` (std alphabet, `={0,2}`, length % 4), filename trim 1..200; service `assertPdfUpload` (1 B..10 MB, `%PDF-` magic) before any mkdir / Cloudinary / index write; `displayFilename` strips path segments + control chars. Frontend sends `btoa()` output (`frontend/src/hooks/use-resumes.ts:47`) → compatible.
```
before: 3 resumes, active 22619844 'reg cv.pdf', 4 files in data/resumes/u1
POST /api/resume ../../evil.exe ("MZ not a pdf")   → 400 "Only PDF files are accepted"
PNG bytes as cv.pdf                                → 400 "Only PDF files are accepted"
"%PDX-1.4 junk"                                    → 400 "Only PDF files are accepted"
"!!!notbase64!!!" / "JVBERi0" (len%4) / "data:application/pdf;base64,…" / "===="
                                                   → 400 "...: contentBase64 — contentBase64 must be valid base64"
"" → 400 "contentBase64 is required" ; 201-char filename → 400 "filename — Too big ... <=200"
→ after all rejects: still 3 resumes, same active, no new file on disk, no *.exe / *evil* anywhere
7 MB real PDF (bigpdf.json)                        → 201 (becomes active)
real PDF "../My CV.pdf"   → 201 filename 'My CV.pdf', storedName 'a1ecbdf8-My_CV.pdf'
real PDF "C:\x\win.pdf"   → 201 filename 'win.pdf' ; ".." → 'resume.pdf' ; "a\u0000b\u0007.pdf" → 'ab.pdf'
```
Note (INFO): the route prefix "filename and contentBase64 are required:" is also used when base64 is invalid — slightly misleading wording, not blocking.
Side finding: the frontend drops these messages ("Upload failed") → new Frontend row QA-071.

## QA-050 — attempt 1 (2026-12-04 ~21:20) → VERIFIED
Code read: `auth.service.ts` — module-level `dummyPasswordHash = Bun.password.hash(random, {algorithm:"argon2id"})` (same Bun default cost as registerUser); unknown username → `Bun.password.verify(password, await dummyPasswordHash)` then 401; 429 check still before hashing.
Fresh backend restart (empty buckets), sequential curl from 127.0.0.1:
```
warm-up unknown user                         401 0.910 s
5 unknown usernames (nouser$RANDOM)          401 0.762 / 0.661 / 0.659 / 0.519 / 0.635 s   mean 0.647 s
5 wrong passwords for real user qauser2      401 0.638 / 0.537 / 0.613 / 0.531 / 0.635 s   mean 0.591 s
body in all 11 cases: {"error":"Invalid username or password"}
```
Difference ≈ 9 % (noise level) vs the original ~7 ms vs ~720 ms. Successful login unchanged (regress.sh login 200).

## QA-051 — attempt 1 (2026-12-04 ~21:22) → VERIFIED
Code read: `backend/src/lib/rate-limit.ts` (fixed-window limiter, expired buckets dropped on read + 5-min unref'd sweep over all stores); `auth.service.ts` login = username|IP bucket (5/15 min) + NEW per-IP bucket (20/15 min), checked before DB/hash; register = per-IP 5/hour counted after Zod validation, before DB/argon2; `env.TRUST_PROXY` → `app.set("trust proxy", …)` (default false). Backend restarted between sub-tests (in-memory buckets).
```
A  21 logins, different usernames, one IP → 20 × 401, then 429; 22nd: 429 Retry-After: 888, {"error":"Too many failed login attempts. Try again later."}
   correct password for qauser1 from the same IP during the IP lock → 429 in 4 ms (refused before hashing; by design)
B  register invalid payload → 400 (not counted); then qauser-new ×4 → 201, existing name → 409 (counted), 6th → 429 Retry-After: 3598
   login still 200 after the sign-up lock (separate limiter)
C1 TRUST_PROXY=1: XFF 10.0.0.1 6 wrong → 401×5, 429 ; correct from .1 → 429 ; XFF .2 wrong → 401, correct → 200 (separate buckets)
   XFF .3 spraying 21 usernames → 401×20, 429 ; XFF .4 correct → 200 (victim on another client IP not locked out)
C2 default TRUST_PROXY=false: XFF .1 5 wrong → 401×5 ; XFF .2 wrong → 429 (XFF ignored, real IP bucket) ; other user qauser1 from same IP → 200
```
Sweep not exercised at runtime (5-min timer); covered by code read + expiry-on-read path.
Note (INFO): behind a reverse proxy TRUST_PROXY must be set (documented in backend/.env.example), otherwise one sprayer still locks the shared proxy IP for 15 min; `TRUST_PROXY=true` without a proxy would let clients spoof X-Forwarded-For — the .env.example recommends a hop count ("1").

## QA-061 — attempt 1 (2026-12-04 ~21:25) → VERIFIED
Code read: `listJobs()` builds one `base` filter (userId + isJobPosting + NOT noise when hideNoise) used by the list `where` and by all four stat counts.
```
user 2 + 3 freshly ingested unscored NEW rows (no AI key → title null):
  GET /api/jobs                 → total 2, items 2, stats {total 2, pending 1, applied 1, skipped 0}   (original bug: stats.total counted the noise)
  GET /api/jobs?hideNoise=false → total 5, items 5, stats {total 5, ...}
user 1: default → total 16 / stats.total 16 ; hideNoise=false → 18 / 18 ; status=PENDING → total 4 = stats.pending 4 ; status=SKIPPED → 6 = stats.skipped 6
```
Stats stay status/search-independent by design (tab badges); `search=cap` → total 3 while stats show the noise-filtered overall counts.

## QA-056 — attempt 1 (2026-12-04 ~21:27) → VERIFIED
Code read: resume.service.ts `syncActiveResumeSkills` on upload / activate / delete-active; `getResumeStatus` / `updateResumeProfile` 404 for ids the user does not own.
```
user 1 cookie, id "doesnotexist" AND user 2's real resume id 8fe7f3f2, on every id route:
  GET status · PATCH profile {"introSummary":"HACK"} · GET file · POST reanalyze · PATCH skills · PATCH active · DELETE · POST intro-video · DELETE intro-video
  → all 18 calls 404 {"error":"Resume not found"} ; user 1 introSummary unchanged ("QA intro") ; user 2 resume untouched
user 3 skill sync (GET /api/profile/preferences extractedSkills = what scoring reads):
  PATCH A/skills [React,TypeScript,Node.js] (A active)  → [React, TypeScript, Node.js]
  upload B (becomes active, no skills)                  → []
  PATCH B/skills [Python,Django]                        → [Python, Django]
  PATCH A/active                                        → [React, TypeScript, Node.js]
  PATCH B/active                                        → [Python, Django]
  DELETE B (active)                                     → [React, TypeScript, Node.js]  (A active again)
  DELETE A (last)                                       → []
  re-upload                                             → []  (tiny PDF has no text skills)
```
Not exercised: the Gemini analysis overwriting confirmed skills after reanalyze (no AI key on the isolated stack).

## QA-060 — attempt 1 (2026-12-04 ~21:30) → VERIFIED
```
POST /api/jobs/ingest (personal key) rawText 20001 → 400 "Invalid job payload: rawText — rawText must be at most 20000 characters" ; 20000 → 201 created
sourceRef / sourceName / sourcePlatform / sourceSubType 201 chars → 400 each ; sourceRef 200 → 201
imageMimeType image/heic / text/html / IMAGE/JPEG → 400 "imageMimeType must be image/jpeg, image/png, image/webp or image/gif"
imageBase64 8,388,609 chars → 400 "imageBase64 is too large (max ~6 MB image)"
POST /api/jobs/simulate imageMimeType text/html → 400 ; rawText 20001 → 400
POST /api/applications/99999/send subject 301 / body 20001 → 400 (before job lookup) ; subject 300 → 404 Job not found (passes validation)
PATCH /api/resume/<active>/profile introSummary 5001 → 400 ; 5000 → 200 (then restored)
POST /api/auth/register {...,"email":"a@b.c"} → 201 (email still ignored, schema not strict — QA-039 unaffected)
```
INFO (not blocking): (1) the worker treats any 4xx except 429 as terminal (`whatsapp-worker/src/services/forwarding.ts:19`), so a WhatsApp post longer than 20,000 chars (WhatsApp allows ~65k) or an image/heic attachment is now dropped permanently instead of being truncated/forwarded text-only; suggest the worker truncate rawText to 20,000 and drop a non-allowlisted image but keep the text. (2) Route prefix "subject and body are required:" also shown for length errors (wording only).

## QA-062 — attempt 1 (2026-12-04 ~21:33) → VERIFIED
```
1) headers — X-Content-Type-Options: nosniff, Referrer-Policy: no-referrer, X-Frame-Options: DENY present on:
   GET /api/health 200, GET /api/jobs 401, GET /nope 404, OPTIONS 204, malformed JSON 400, evil-Origin POST 403, /api/docs
   Swagger regression: GET /api/docs 200, /api/docs/openapi.json → 24 paths
2) session purge — scratch DB: 2 of user 3's sessions + 1 of user 2's set to expiresAt 2026-12-01; login as user 3 → 200,
   user 3 expired rows 2 → 0, user 2's expired row untouched (left for the hourly job). Hourly `purgeExpiredSessions()` timer in server.ts (unref'd, deleteMany expiresAt <= now): code review only.
3) change-password newPassword == currentPassword (valid session) → 400 "New password must be different from the current password";
   same value with a wrong current → same 400 (input comparison only, leaks nothing); different + wrong current → 400 "Current password is incorrect";
   both user-2 sessions still 200 afterwards.
4) GET /api/resume/<id>/file
   "My CV.pdf"       → Content-Disposition: inline; filename="My CV.pdf"; filename*=UTF-8''My%20CV.pdf
   'Résumé "x".pdf'  → Content-Disposition: inline; filename="R_sum_ _x_.pdf"; filename*=UTF-8''R%C3%A9sum%C3%A9%20%22x%22.pdf
```
