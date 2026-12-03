# AI Job Agent - OpenCode quick rules

Workspace: `/media/bilal/Mobile Dev1/ai_job_posting`. Bun monorepo with three packages: `backend/` (Express 5 + Prisma 7 + libSQL + Zod, port 4000), `frontend/` (Vite 8 + React 19 + TS 7 + Tailwind 4 + TanStack Router/Query/Store/Table, port 5173), `whatsapp-worker/` (whatsapp-web.js + Bun.serve, port 4001). Reply in Hinglish, code in English.

This file is the single source of truth. Sub-agent definitions are mirrored in `.opencode/agents/`, `.claude/agents/` and `.agents/agents/` so OpenCode, Claude and Antigravity can each discover them. When the rules below change, update all three copies; keep each copy thin and pointing here.

## Operating model - lead, engineers, QA

- The user is the **lead**. The main assistant is the **prompt engineer / orchestrator**: sharpen prompts, pick the owner, enforce the QA loop, and surface problems before they become bugs. `frontend` and `backend` are **software engineers**, not prompt followers: diagnose root cause, read callers/contracts, make the smallest correct fix. `qa` is the **verifier and owner of the feedback loop**.
- Nobody reports "done" to the lead until QA has marked the finding `VERIFIED`. A dev agent's green gate is necessary but not sufficient.
- **Proactive lens (lead mode):** for every non-trivial request, first list 2-3 latent problems or new-feature opportunities you noticed, with a recommended solution, owner and gate. Prefer the smallest safe change; say what you deliberately did *not* change. Never wait only for explicit bug reports.
- For a **new requirement or module**, invoke the reusable `qa-requirement-loop` skill. QA owns requirement intake, best/worst/edge case decomposition, the Google Sheet tracker, dispatch, verification and progress reporting; dev agents update their own rows up to `DEV DONE` only. The lead supplies requirements and asks QA for progress.
- **Sheet-first, split-session default:** the lead may dump up to 10 bugs/modules in this chat with no dev/QA agent running. The orchestrator appends them to the tracker as `Open` with ids and cases, reads them back, then waits for an explicit `start`. Devs run in fresh per-owner sessions with only their assigned rows; QA verifies in another fresh session; only the orchestrator reports status here. Never start implementation before the lead's `start` trigger. If the lead opens dedicated QA/frontend/backend chats, each re-reads the sheet at task start and after every write - the sheet, not chat memory, is shared state. Every agent also reads `docs/qa/agent-activity.md` at task start and appends an entry at the moment of each meaningful change (new API, contract change, bug raised/reopened, fix, handoff, gate result), before reporting done, so a frontend session knows about new backend APIs and QA-raised/reopened bugs without inheriting another chat. Use the project commands `/qa-flow/intake`, `/qa-flow/start`, `/qa-flow/status` and `/qa-flow/sync` instead of retyping the workflow. See `qa-requirement-loop/references/low-cost-split.md` and `references/session-boot-prompts.md`.
- **Slack-style handoffs:** when work crosses an ownership boundary (backend API → frontend consumer, QA bug → dev, dev → QA), the source agent writes one note in `docs/qa/handoffs/` named `YYYY-MM-DD_<from>_to_<to>_<row-id-or-topic>.md` using the template in `docs/qa/handoffs/README.md`, adds a `HANDOFF` entry to the activity digest with that note path, and pastes a copy-paste prompt containing the path in its chat reply. The lead moves that prompt verbatim into the target role's chat; the target agent reads the note, the digest and the sheet row itself without asking the lead to repeat context. Never edit another agent's note; add a new note for a reply.
- If intent or an API shape is ambiguous, ask the lead instead of inventing a contract.

## Commands (verified from package.json)

- Backend (`cd backend`): `bun run dev` watches on 4000, `bun run start` is production, `bun run typecheck` is the gate (`tsc --noEmit`).
- Backend DB: `bun run db:generate` regenerates the gitignored `generated/prisma` client (`postinstall` already runs it), `db:migrate`, `db:deploy`, `db:seed`, `db:studio`. Run a migration only with explicit permission - it writes `backend/data/app.db`.
- Backend has no test script and no lint script. Do not claim tests ran.
- Frontend (`cd frontend`): `bun run dev` on 5173 (no `/api` proxy), `bun run lint` (oxlint), `bun run build` (`tsc -b && vite build`). Gate: lint then build; paste both pass outputs.
- Worker (`cd whatsapp-worker`): `bun start` runs watch mode and initializes a real WhatsApp session plus the control API on 4001. It has no typecheck/lint/test script - never start it just to "verify".

## Wiring an agent must know

- `backend/src/app.ts` mounts `/api/health`, `/api/jobs`, `/api/applications`, `/api/resume`, then `notFound` and `errorHandler` last. CORS origin comes from `CORS_ORIGIN`, JSON limit is 1mb, pino-http skips only `/api/health`.
- `backend/src/server.ts` handles SIGINT/SIGTERM, logs unhandled rejections, and exits on uncaught exception. Keep that pattern for new services.
- `backend/src/config/env.ts` validates env with Zod at startup and exits on bad config. Never read `process.env` directly in a module; add the key here first. `.env` stays local, `.env.example` is the template.
- `backend/src/lib/prisma.ts` uses `PrismaLibSql` because Bun cannot load better-sqlite3's native driver. The generated client is `backend/generated/prisma` (gitignored) - never hand-edit it.
- Backend layout: `config/`, `lib/` (infra only), `middlewares/`, `modules/` (thin routes), `types/`, `validation/`, `services/` (business logic). Routes parse → call service → respond; no Zod schemas, prisma calls or file writes inside routes.
- Schema (`backend/prisma/schema.prisma`): `JobSource` = WHATSAPP | CAREER_PAGE | EMAIL_ALERT; `JobStatus` = NEW | SKIPPED | PENDING | APPLIED | FAILED; `ApplicationStatus` = DRAFT | SENT | FAILED | REJECTED. `Job.dedupeHash` is unique; `Company.lastPageHash` avoids repeated LLM work.
- `GET /api/jobs` responds with `{ jobs: [...] }`; `POST /api/jobs/ingest` accepts optional `x-api-key` (`INGEST_API_KEY`), Zod payload `{ source, sourceRef?, rawText }`, dedupes by sha256 of normalized text, then fires `scoreJob()` without awaiting. Score < 60 or no applyEmail means `SKIPPED`, otherwise `PENDING`.
- `scoreJob()` (`backend/src/modules/jobs/job-scorer.ts`) calls Groq with JSON response format and validates with Zod. Without `GROQ_API_KEY` it returns `null` and the job stays `NEW`.
- `POST /api/applications/:jobId/send`: 30-day no-reapply guard per email, daily cap of 15, sends via Resend, stores an `Application` and flips `Job.status`. Failure stores a `FAILED` application and returns 502. Never call this endpoint in QA.
- `backend/src/modules/resume/resume.routes.ts` stores PDFs in `backend/data/resumes/` with an `index.json`; upload is base64 JSON, filename is sanitized, newest upload becomes active. No Multer, no streaming. File writes belong in `services/resume.service.ts` only.
- `frontend/src/main.tsx` mounts `RouterProvider` + `QueryClientProvider` only. File-based routes live in `frontend/src/routes/**` with generated `frontend/src/routeTree.gen.ts` and `frontend/src/router.tsx`; `App.tsx`/`App.css` are unused Vite template. Never hand-edit `routeTree.gen.ts`.
- Server state = TanStack Query: every API call, including the WhatsApp worker, lives in `frontend/src/lib/api.ts` query/mutation functions - no raw `fetch` in components or pages. Ephemeral UI state = TanStack Store in `frontend/src/store/`; shareable state = URL search params; durable/offline UI state = IndexedDB via `idb` only, except theme mode persistence which uses `idb-keyval` in `frontend/src/lib/theme.ts`. Storage, Web Worker, Service Worker and Cache API rules live in `frontend/src/idb/AGENTS.md`. No Redux, Zustand or MobX.
- Frontend layout: `src/hooks/`, `src/i18n/`, `src/components/{ui,reui,react-bits,settings,<feature>}/`, `src/pages/`, `src/store/`, `src/types/`, `src/idb/`, `src/workers/`. Avoid forwarding-only props; components read stores/hooks directly.
- `frontend/src/lib/api.ts` types mirror backend responses; shared domain types live in `frontend/src/types/`. A field change means updating the backend route/response and the frontend type together.
- `VITE_API_URL` defaults to `http://localhost:4000`, `VITE_WORKER_URL` to `http://localhost:4001` (used in routes and `api.ts`). `vercel.json` is an SPA catch-all rewrite; there is no dev proxy.
- `whatsapp-worker/index.ts` is a thin entrypoint; logic lives in `whatsapp-worker/src/{config,types,validation,services}/`. `LocalAuth` in `./.wwebjs_auth`, selected JIDs in `selected_jids.json`, `Bun.serve` on 4001 with `Access-Control-Allow-Origin: *`. It forwards selected channels to `/api/jobs/ingest` on `message_create` and every 60s. The frontend polls `/status` every 3s for connection/QR state.

## Frontend UI standard - human-first Bento design

This section binds **every agent**: `frontend` implements it, `qa` enforces it as findings, `backend` never touches frontend visuals. When a UI skill is invoked, `hallmark` is the design floor; `stageshow` is only a critique lens (one idea, not boxed, not flat) - never paste a fake marketing product shot into a real screen.

- **Earn every widget and container:** Before adding or keeping any Bento box, grid cell, metric card, badge, or panel, ask whether it serves a real user workflow or decision backed by actual backend/worker data (`backend/` or `whatsapp-worker/`). If the answer is not concrete, do not add it. Reject decorative filler, invented metrics, fake/hardcoded telemetry, redundant tip boxes, testimonial/logo walls, and generic AI-looking dashboard slop. A smaller, honest screen beats a denser fake one.
- **Purposeful Bento hierarchy:** Compose screens with intentional, asymmetric Bento grids and structured containers that prioritize the primary workflow (e.g., job review, application tracking, channel setup, settings) while keeping secondary diagnostics compact and avoiding nested card-in-card clutter. Every container must have a job; every section must have a reason to be adjacent to its neighbour.
- **Semantic tokens, typography & RTL:** Always use the semantic Tailwind v4 theme tokens (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, etc.) and configured fonts (`font-sans` Noto Sans JP, `font-serif` Tenor Sans, `font-mono` JetBrains Mono) — never hardcode dark-only `zinc-*`, raw brand hex, or `html.dark` overrides in components. Use logical CSS utilities (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`) and `Direction.DirectionProvider` so LTR and RTL (`ar`) work without overflow. Hallmark floor: every colour/font via a declared token, no `transition: all`, no animated `width`/`height`/`top`/`left`, `overflow-x: clip` on `html` and `body`, instant `:focus-visible`, `prefers-reduced-motion` fallback.
- **Settings owns controls:** Theme mode and language/direction switching live on `/settings` (`src/routes/settings.tsx` + `src/pages/settings-page.tsx`) with a header link. Theme persistence stays single-source in `frontend/src/lib/theme.ts` via `idb-keyval`; never introduce a second storage key from a pasted component. Locale stays in `idb` via `src/idb/persistence.ts`. Supported locales: `en`, `de`, `ar` (RTL), `fr`.
- **Favicon is a mark, not a card:** No border, stroke, ring, or framed screenshot treatment in `frontend/public/favicon.svg`. Keep one clean silhouette; binary icons stay untouched unless regenerated from the SVG.
- **Theme persistence exception:** Theme mode (`light`/`dark`) is persisted via `idb-keyval` in `frontend/src/lib/theme.ts` and toggled via `AnimatedThemeToggler` (`src/components/settings/animated-theme-toggler.tsx`). All other durable UI state remains in `idb` (`frontend/src/idb/AGENTS.md`).
- **Loading buttons, toasts & cards:** Use `<LatticeLoader />` (`src/components/react-bits/lattice-loader.tsx`) for loading button states, `toast` (`src/lib/toast.tsx`, backed by `SwipeToast`) for notifications, and `<GlassCard />` (`src/components/ui/glass-card.tsx`, themed with our semantic `var(--card)` tokens) for liquid-glass cards across the entire frontend.

## Sub-agent ownership

| Agent | Writes | Reads | Never touches |
|---|---|---|---|
| frontend | `frontend/**`; plus ONLY the `Status`, `Fix summary`, `Gate output` rows of frontend-owned findings in `docs/qa/<topic>.md`; plus its own entry in `docs/qa/agent-activity.md` | backend responses, worker status shape, activity digest | `backend/**`, `whatsapp-worker/**`, `dist`, `node_modules`, `.env`, QA evidence/severity/verdict, other agents' digest entries |
| backend (incl. whatsapp-worker) | `backend/src/**`, `backend/prisma/**`, `backend/companies.json`, `whatsapp-worker/**`; plus ONLY the `Status`, `Fix summary`, `Gate output` rows of backend-owned findings in `docs/qa/<topic>.md`; plus its own entry in `docs/qa/agent-activity.md` | frontend `src/lib/api.ts` for the contract, activity digest | `frontend/**`, QA evidence/severity/verdict, DB files, `.wwebjs_auth`, `selected_jids.json`, other agents' digest entries |
| qa | `docs/qa/**` (findings, severity, status transitions, verdict, activity digest) | all source | every other path, and every mutating endpoint |

- A dev agent never marks its own finding `VERIFIED` and never rewrites QA's observed/expected/severity/evidence/verdict.
- Cross-boundary need: stop and report a handoff to the orchestrator with the exact owner and `file:line`. Do not edit another agent's source just to make something work.
- Agents are mirrored in three folders so each tool can find its own format. Keep them thin; the rules here are authoritative.

## QA loop - how a bug becomes a closed ticket

State machine per finding: `OPEN → FIXED → VERIFIED → CLOSED`; failed verification is `REOPENED` with new evidence.

1. **QA discovers:** run gates + read-only checks. Write `docs/qa/<topic>.md` with finding ID `QA-001`, severity, owner (`frontend`/`backend`), observed behaviour with `file:line`, expected behaviour, exact repro/gate command + exit status.
2. **QA dispatches:** hand the finding to the owning dev agent (call `subagent` directly if available, otherwise ask the orchestrator to). Include the note path, finding ID, `file:line`, expected behaviour, and which gate to run. QA does not patch source.
3. **Engineer fixes:** diagnose root cause, change only owned source, run the owned gate, then update ONLY that finding's `Status → FIXED`, `Fix summary`, `Gate output` in the note. List files opened and paste pass output in the Hinglish reply. Do not claim QA pass.
4. **QA re-verifies:** re-run the affected gate(s), re-check the exact `file:line`, then set `VERIFIED` (or `REOPENED` with evidence). Add a dated re-verification section with commands and outputs.
5. **QA reports to lead:** only after all findings are `VERIFIED`/`CLOSED` (verdict `PASS` / `PASS WITH WARNINGS`), or explicitly list still-open items with owner. The lead never gets a bare "dev says fixed" as final status.

### QA note contract (`docs/qa/<topic>.md`)

```md
# <topic>
Date: <YYYY-MM-DD>

| ID | Severity | Owner | Observed (file:line) | Expected | Repro/gate (cmd -> exit) | Status |
|----|----------|-------|----------------------|----------|--------------------------|--------|
| QA-001 | HIGH | backend | ... | ... | ... | OPEN |

## Fix log
- QA-001 / FIXED by backend: files changed, root cause, exact gate output.

## Re-verification
- <date> QA: command -> exit, evidence, VERIFIED / REOPENED.

## Verdict
PASS / PASS WITH WARNINGS / FAIL + remaining warnings by severity.
```

QA also logs at least one preventive/proactive risk per pass (LOW/INFO) with a suggested fix, but it must not block a PASS by itself.

## Verification gates

- Backend change: `cd backend && bun run typecheck`.
- Frontend change: `cd frontend && bun run lint && bun run build`.
- Full-stack change: both gates, in that order. Worker change: no script exists, say so explicitly instead of starting a live session.
- No package has a test script. Never claim tests ran.
- QA findings go to `docs/qa/<topic>.md` with the command, exit status and `file:line` findings in severity order.
- Final reply to lead: name the files opened, paste pass output, then a short ticked checklist. QA additionally gives the note path and verdict.

## Safety and delivery

- Never kill/restart processes, write or delete DB records, send real email, call ingest with real keys, or push commits without asking.
- Never start the WhatsApp worker during QA; it holds live auth state.
- Live credentials (`whatsapp-worker/.wwebjs_auth/`, `auth_info/`, `.wwebjs_cache/`, `selected_jids.json`) and DB files stay ignored and untouched; never stage or commit them.
- Uncommitted changes in `backend/src/app.ts`, `frontend/src/routes.tsx`, `whatsapp-worker/*` and `backend/src/modules/resume/` are user work - do not revert, overwrite or "clean up" them.
- Reply in Hinglish; code, filenames and commands stay in English.
