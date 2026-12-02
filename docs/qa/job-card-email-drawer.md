# QA — Job cards: no-email ingest, skip reason, apply drawer, CV attachment

- **Date:** Mon Nov 30 2026
- **Mode:** QA requirement intake (read-only over source). No source file, DB record, endpoint, service or process was touched. No gate was run in this phase — no code changed yet.
- **Sheet:** `AI Job Agent - QA Bug Tracking` / worksheet `Admin bug report`, sheet id `1Usc9WHqlNHBIcbT6dnIl_oxExkKBT-PUPY2VhmJYe8c`. Sheet remains the status authority.
- **Rule source:** root `AGENTS.md` + `qa-requirement-loop` skill (sheet-first, split-session: no dev work before the lead's explicit `start`).

## Lead requirement (verbatim intent)

1. Home page cards par jin jobs ka `applyEmail` nahi hai, unhe DB me save hi nahi karna.
2. JO `SKIPPED` hai, uska reason card par dikhe.
3. Card click karne par Upwork-style **right drawer** khule; usme email, subject, CV aur (agar skipped ho) skip reason ho.

## Decisions confirmed by the lead (2026-11-30)

| # | Decision | Consequence |
|---|---|---|
| D1 | Score pehle, phir insert | `POST /api/jobs/ingest` Groq scoring await karega; no-email par koi Job row nahi. Response `200 {status:"skipped_no_email", id:null}` (`IngestResponse` me naya status). |
| D2 | Skip reason score se derive | Naya Prisma column / migration nahi. Text: `Match score X% — 60 threshold se kam`. Legacy `applyEmail:null` ke liye `No apply email`. |
| D3 | Drawer `?job=<id>` se | Shareable URL state; `/jobs/$jobId` deep-link rehta hai. Send drawer ke andar hi, existing mutation se. |
| D4 | CV dikhana + attach | `POST /api/applications/:jobId/send` active resume PDF ko Resend `attachments` me bhejega. Frontend active CV naam + `/api/resume/:id/file` link dikhayega. Subject prefilled + editable (title/company se). |

## Tracker rows (all `Open`, awaiting explicit `start`)

| Row | ID | Owner | Type | Scope |
|-----|----|-------|------|-------|
| 2 | JA-001 | backend | BE | No-email jobs score-before-insert; response `skipped_no_email`; Groq failure me koi partial row nahi; dedupe duplicate guard. |
| 3 | JA-002 | Frontend | FE | `SKIPPED` card par derived reason; drawer me 'Match reason' ki jagah **'No match reason'** (JA-010 text reuse, ek hi block); null-score legacy fallback; 59/60 boundary. |
| 4 | JA-003 | frontend | FE | Card click → right drawer via `?job=id`; email/subject/body/CV/skip reason/Send; deep-link aur `?apply` ke saath conflict nahi. |
| 5 | JA-004 | backend | BE | Active resume PDF Resend attachments me; missing resume → 400 before send; 30-day/15-per-day guards unchanged. |

Read-back: rows 3 and 4 verified via `qa-sheet.get_frontend_bugs_online({only_open:false})` (FE filter); rows 2 and 5 verified via read-only gspread row lookup (BE filter alag agent config me hai). `get_status_list()` values used verbatim: `Open`.

## Case coverage (full scenarios live in each row's `comment`)

- **Best:** email + score ≥ 60 → created/PENDING; skipped card shows score reason; drawer opens and shares URL; CV attached → SENT/APPLIED.
- **Worst:** Groq 5xx/invalid JSON → no partial row, 502; unknown job id → drawer error; no active resume → 400 before Resend; corrupt PDF → 502 without SENT record.
- **Edge:** duplicate rawText; no `GROQ_API_KEY` (assumption: row `NEW` as today, kyunki no-email decide nahi hota); legacy SKIPPED with null score/email; score 59 vs 60; `?apply` + `?job` don't open; multiple resumes → sirf active.
- **State/experience:** loading skeleton, error, success/APPLIED disabled send, empty list.
- **Security/data:** `x-api-key` guard unchanged, no raw email guess from rawText, sanitized CV filename, no absolute paths/credentials in sheet or logs.

## Gates to run after dev work (not run in intake)

- Backend rows (JA-001, JA-004): `cd backend && bun run typecheck` → exit `0` expected.
- Frontend rows (JA-002, JA-003): `cd frontend && bun run lint && bun run build` → exit `0` expected.
- Full-stack verification: both, in that order. No test script exists in any package — never claim tests ran.
- Worker change: none planned. Its `forwarding.ts` logs only HTTP status, so the new ingest response body needs no worker edit.

## Preventive / proactive risks (INFO/LOW, do not block)

1. **INFO — dedupe loss:** naye no-email jobs ka `dedupeHash` persist nahi hoga, isliye wahi post har 60s me dobara score ho sakti hai. Lead ne ye tradeoff accept kiya. Agar future me API cost dikhe to hash-only tombstone table (migration ke saath) recommended. Owner: backend.
2. **LOW — `?apply` aur `?job` state collision:** dono URL params ek hi home route par hain; drawer priority clear nahi kiya gaya to do overlay ek saath dikhte hain. JA-003 me case likha hai; QA verify karega. Owner: frontend.
3. **LOW — `matchReason` vs skip reason (resolved by lead, 2026-11-30):** pehle dono alag labels me dikhane ka risk tha; ab SKIPPED par drawer me **ek hi 'No match reason' block** (JA-010 text + JA-002 threshold line) — duplicate text avoid. Owner: frontend. Gate: `lint && build`.

## Second intake — AI filtering by resume skills (same day)

Lead ne ek aur requirement di: AI abhi resume ke skills ke hisaab se filter nahi karta aur sirf suitable jobs par apply hona chahiye.Confirmed decisions (lead chose non-default options where marked):

| # | Decision | Consequence |
|---|---|---|
| D5 | **PDF se auto-extract** (lead choice, recommended nahi tha) | Upload par PDF text parse karke skills nikalni hongi; nayi dependency dev evaluate karega. |
| D6 | **Recommend + Apply lock** (lead choice, recommended nahi tha) | Koi auto-send nahi. Fit badge + non-fit par Apply disabled; manual send hi rahega. |
| D7 | **Skills edit /resumes page par** (lead choice) | Settings me nahi; har resume card par chips edit. |
| D8 | Extraction **upload ke waqt** | Scoring sirf stored skills padhega; baar-baar PDF parse nahi. |
| D9 | `PATCH /api/resume/:id/skills`, body `{skills: string[]}`, response `{resume, resumes}` | Naya endpoint; POST/PATCH active/DELETE unchanged. |

### Added tracker rows (all `Open`)

| Row | ID | Owner | Scope |
|-----|----|-------|-------|
| 6 | JA-005 | backend | Upload-time PDF skill extraction → resume metadata; `scoreJob()` active resume skills se; hardcoded profile hataana; threshold 60 unchanged. |
| 7 | JA-006 | backend | `PATCH /api/resume/:id/skills` + Zod validation + 404/400/edge cases. |
| 8 | JA-007 | frontend | `/resumes` cards par editable skill chips; save via JA-006; inline error state. |
| 9 | JA-008 | frontend | Fit badge + Apply lock on cards/drawer; empty-skills fallback; no fake badge; no auto-apply. |

Read-back: rows 8/9 via `qa-sheet` MCP (FE filter), rows 6/7 via read-only gspread (BE filter). Total tracked rows now **8**, within the 10-item batch cap.

### Extra cases covered

- **Worst:** encrypted/scanned/image-only PDF → upload success, `skills=[]`, manual correction; no crash, no raw text in logs.
- **Worst:** invalid PATCH body / unknown resume id → 404 or 400, no partial write.
- **Edge:** multiple resumes → sirf active ki skills; active delete → empty-skills fallback; duplicate/case-variant skills normalized.
- **State:** empty skills hint, inline PATCH error, neutral badge when skills unavailable, APPLIED/FAILED lock irrespective of fit.
- **Security:** untrusted PDF, size/type validation, no JS execution, sanitized skill strings, no absolute disk paths in responses.

## Third intake — card dates (same day)

Lead ne teesri chhoti requirement di: cards par date dikhe — naye job par posted date, send ho gayi ho to sent date.

| Decision (lead) | Consequence |
|---|---|
| Sent date **FE `/api/applications` se merge** | Backend change nahi. Existing `useApplicationsQuery()` cache se `jobId → sentAt` map. |
| `APPLIED → sentAt`, **baaki sab → `createdAt`** | `NEW/PENDING/SKIPPED/FAILED` par `Posted <date>`; `APPLIED` par `Sent <date>`. |

### Added row

| Row | ID | Owner | Scope |
|-----|----|-------|-------|
| 10 | JA-009 | frontend | Card par ek date line; FE merge; applications loading/error fallback; legacy APPLIED/FAILED fallback; locale + RTL-safe format. |

Read-back via `qa-sheet.get_frontend_bugs_online({only_open:true})`: row 10 `Open`, FE. Total tracked rows now **9** (batch cap 10 ke andar; ek slot bacha hai).

Cases in row `comment`: best (NEW posted / APPLIED sent), worst (applications query loading/error, no raw fetch in component), edge (legacy APPLIED without Application, FAILED with `sentAt:null`, multiple applications → latest SENT), UI (single honest date line, semantic token, `text-start`).

## Sheet amendments (same day, lead-driven)

| Change | Detail |
|---|---|
| JA-003 clarification | **View button opens the `?job=id` drawer, not a new page.** Card click and View button both open the drawer; `/jobs/$jobId` stays only as a direct deep-link. Added case: avoid double-toggle/event bubbling, keep keyboard focus and Escape close. |
| Owner values | `Assign To` normalized to `Frontend` / `Backend` (capitalized) on rows 2-10. |
| Cross-boundary rows | `Problem Type = Frontend, Backend` for **JA-001** (`skipped_no_email` new response), **JA-005** (new `skills[]` field), **JA-006** (new `PATCH /api/resume/:id/skills`). Primary owner recorded as **Backend** with an explicit FE handoff note in each `comment`; FE is acknowledging/consuming, not editing backend source. |
| Unchanged | All 9 rows remain `Open`; no dev agent dispatched; no gate run; no source touched. |

Read-back after amendment: `qa-sheet.get_frontend_bugs_online({only_open:false})` shows all 9 rows with capitalized owners and the three cross-boundary rows; read-only gspread confirms rows 2/6/7. F2 needed one targeted correction after a partial write; verified `F2 = Frontend, Backend`.

## Fourth intake — score justification (same day, batch now full)

Lead asked: score kis calculations ke according diya gaya, uski justification bhi dikhe. Ambiguity pe 3 sawal kiye; jawab nahi aaya tha (`Unanswered`), isliye **recommended defaults** apply kiye aur wahi catch-up reply me lead ne nayi sheet convention confirm ki.

| Decision applied | Consequence |
|---|---|
| Existing `matchReason` ko detailed banao | **No new Prisma column / migration.** Prompt se matched skills + missing skills + weight wali clear line. |
| Content = **matched + missing + weight** | Jaise `62% — React/TypeScript/Node matched, Go missing; 3+ yrs exp OK`; comparison active resume ki skills (JA-005) se. |
| **Card + drawer dono** | Card par chhota `line-clamp`, drawer me poori justification; **SKIPPED par 'Match reason' ki jagah 'No match reason'** (JA-002 ke saath ek hi non-match block, alag label nahi). |

### Added row

| Row | ID | Owner | Type | Scope |
|-----|----|-------|------|-------|
| 11 | JA-010 | Backend | Frontend, Backend | Detailed `matchReason` via Groq prompt + scorer; FE renders on card/drawer. Primary Backend, FE handoff in `comment`. |

Read-back via `qa-sheet.get_frontend_bugs_online({only_open:false})`: row 11 `Open`, owner `Backend`, type `Frontend, Backend`. Total tracked rows **10/10** — batch cap full; agla requirement naye batch me jayega.

Cases in row `comment`: best (matched/missing/weight readable), worst (empty skills → `Resume skills unavailable; score based on posting only`, no invented skill), edge (long text → card clamp, drawer full; legacy short `matchReason` as-is; SKIPPED drawer me 'Match reason' → 'No match reason' label swap aur JA-002 threshold line usi block me), security (no PII/raw prompt/secrets in logs). Gates: `bun run typecheck` + `bun run lint && bun run build`; migration nahi.

## Sheet convention update (lead, same day)

Lead ne **`Assign To` aur `Problem Type` dono columns ko `Frontend` / `Backend` values par normalize kiya aur multi-selection enable kiya** — isliye `FE,BE` ab valid value nahi hai. QA ne lead ki manual edits **revert nahi** ki; jo naya JA-010 row `FE,BE` ke saath gaya tha, usse bhi `Frontend, Backend` me align kiya (write idempotent tha — dropdown/read-back me value pehle se normalize ho chuki thi).

Final sheet state (read-only gspread, rows 2-11):

| Row | ID | Problem Type | Assign To | Status |
|-----|----|--------------|-----------|--------|
| 2 | JA-001 | Frontend, Backend | Backend | Open |
| 3 | JA-002 | Frontend | Frontend | Open |
| 4 | JA-003 | Frontend | Frontend | Open |
| 5 | JA-004 | Backend | Backend | Open |
| 6 | JA-005 | Frontend, Backend | Backend | Open |
| 7 | JA-006 | Frontend, Backend | Backend | Open |
| 8 | JA-007 | Frontend | Frontend | Open |
| 9 | JA-008 | Frontend | Frontend | Open |
| 10 | JA-009 | Frontend | Frontend | Open |
| 11 | JA-010 | Frontend, Backend | Backend | Open |

**LOW / INFO preventive risk (does not block PASS):** `qa-sheet.get_frontend_bugs_online()` ka default `problem_type` filter ab bhi literal `FE` dhundhta hai — nayi convention me `total: 0` milta hai. **Workaround:** `problem_type: "Frontend"` aur `problem_type: "Backend"` explicitly pass karein (verify: 9 + 5 rows, 4 overlap = 10 unique). Ya read-only gspread se seedha `row_values` padhein. Agla QA/agent isi ka use kare, warna "sheet khali hai" galat conclude kar sakta hai.

## Drawer field clarification — 'No match reason' (same day, amendment)

Lead: **View par click karne par 'Match reason' field dikhti hai; criteria se niche (SKIPPED / score < 60) hone par uski jagah 'No match reason' aaye — AI ne kyun match nahi kiya wo bataye.**

| Decision (lead) | Consequence |
|---|---|
| **Naya row nahi — amend JA-010 + JA-002** | Batch 10/10 full; ye display-rule refinement hai. JA-003 ko bhi pointer mila (drawer owner). Sab 10 rows `Open` rahe. |
| **JA-010 ka detailed text reuse, label badlo** | `matched + missing + weight` wali existing `matchReason` hi non-match explanation hai. **Koi naya DB column / migration / backend endpoint nahi.** |

### Amended rows (read-back verified via read-only gspread)

| Row | ID | What changed |
|-----|----|--------------|
| 3 | JA-002 | Description: drawer par `'Match reason'` ki jagah `'No match reason'` (JA-010 reuse), threshold line isi block me. `STATE` line: do alag label/block **nahi**; PENDING/APPLIED par `'Match reason'` normal. Clarification line appended. |
| 4 | JA-003 | Comment me drawer-field clarification: SKIPPED par label swap, non-skipped par normal. |
| 11 | JA-010 | Description: SKIPPED par isi text ko `'No match reason'` label ke saath dikhana. Handoff line aur EDGE line conflicting "alag labels" hata kar merged block likha. Clarification line appended. |

Conflict resolved: pehle JA-010 me "SKIPPED justification aur skip reason **alag labels** me" tha — ab **ek hi non-match block** hai (detail + threshold). Isse drawer me duplicate reason text nahi dikhega.

Case coverage already in rows: SKIPPED + `matchScore` null → `'Skipped (reason unavailable)'`; legacy `applyEmail:null` → `'No apply email'`; 59 vs 60 boundary; lambi LLM text → card `line-clamp`, drawer full; legacy short `matchReason` as-is; empty resume skills → `'Resume skills unavailable; score based on posting only'` (koi invented skill nahi).

Gates unchanged: backend `bun run typecheck`; frontend `bun run lint && bun run build`. **No gate run in intake.**

## Status

**INTAKE COMPLETE (JA-001..JA-010, with amendments) — waiting for lead's explicit `start`.** No dev agent dispatched, no `DEV DONE`, no `VERIFIED`. Dev agents may update only their owned rows up to `Devdone` / `Server Done`; only QA writes `Verified`.
