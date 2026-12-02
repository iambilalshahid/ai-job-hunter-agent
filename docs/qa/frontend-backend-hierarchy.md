# QA — Frontend + backend/worker hierarchy refactor

- **Date:** Sun Nov 29 2026
- **Scope:** read-only review of the completed hierarchy refactor across `frontend/`, `backend/`, `whatsapp-worker/`.
- **Mode:** QA sub-agent. No source file was edited. No dev server, WhatsApp worker, DB file, `.env`, `.wwebjs_auth`, `selected_jids.json` or mutating endpoint was touched. No live session was started. No tests were run — **no test script exists in any package**.
- **Authoritative rules:** `/media/bilal/Mobile Dev1/ai_job_posting/AGENTS.md` and `frontend/src/idb/AGENTS.md`.

---

## 1. Verification gates (exact commands, exit statuses, output)

All three commands were run from the workspace root with the requested `cd … && …` form; exit status was captured immediately after each command.

| # | Exact command | Exit status | Result |
|---|---|---|---|
| 1 | `cd frontend && bun run lint` | `0` | PASS (100 warnings, non-blocking) |
| 2 | `cd frontend && bun run build` | `0` | PASS (one chunk-size warning) |
| 3 | `cd backend && bun run typecheck` | `0` | PASS (clean) |

### 1.1 `cd frontend && bun run lint` — exit `0`

```
$ oxlint
```

Exit `0` with 100 warnings: 8 in app source (`src/**`) and 92 in `.agents/skills/stageshow/**` tooling/skill files (not app source). The complete, unabridged 100-line warning output is in **Appendix A**; the 8 app-source sites are also itemised in LOW-5.

### 1.2 `cd frontend && bun run build` — exit `0`

```
$ tsc -b && vite build
vite v8.4.0 building client environment for production...
transforming...
✓ 2592 modules transformed.
rendering chunks...
computing gzip size...
dist/assets/job-filter.worker-Bdr6PCDO.js                    0.51 kB
dist/index.html                                              0.97 kB │ gzip:   0.51 kB
dist/assets/geist-cyrillic-ext-wght-normal-DjL33-gN.woff2    7.42 kB
dist/assets/geist-vietnamese-wght-normal-6IgcOCM7.woff2      8.00 kB
dist/assets/geist-cyrillic-wght-normal-BEAKL7Jp.woff2       15.08 kB
dist/assets/geist-latin-ext-wght-normal-DC-KSUi6.woff2      16.51 kB
dist/assets/geist-latin-wght-normal-BgDaEnEv.woff2          29.40 kB
dist/assets/index-DqiBRXqE.css                              86.10 kB │ gzip:  14.77 kB
dist/assets/_jobId-BZYVYggL.js                               0.07 kB │ gzip:   0.09 kB
dist/assets/applications-BZYVYggL.js                         0.07 kB │ gzip:   0.09 kB
dist/assets/resumes-BZYVYggL.js                              0.07 kB │ gzip:   0.09 kB
dist/assets/routes-BZYVYggL.js                               0.07 kB │ gzip:   0.09 kB
dist/assets/whatsapp-BZYVYggL.js                             0.07 kB │ gzip:   0.09 kB
dist/assets/useStore-Dik9pO3L.js                             0.08 kB │ gzip:   0.10 kB
dist/assets/x-UhiIqKhj.js                                    0.41 kB │ gzip:   0.26 kB
dist/assets/alert-Qf0jSOqr.js                                1.74 kB │ gzip:   0.77 kB
dist/assets/status-badge-CAPrLVv6.js                         1.92 kB │ gzip:   0.85 kB
dist/assets/refresh-cw-C_cVPgqQ.js                           2.60 kB │ gzip:   1.12 kB
dist/assets/use-jobs-BUbe7zWK.js                             2.82 kB │ gzip:   1.42 kB
dist/assets/_jobId-Zcoh8gx1.js                               3.24 kB │ gzip:   1.14 kB
dist/assets/applications-GppMQEjP.js                         4.09 kB │ gzip:   1.33 kB
dist/assets/useQuery-Ch3HFtsM.js                             7.93 kB │ gzip:   2.92 kB
dist/assets/whatsapp-Bzh8rWsz.js                            10.62 kB │ gzip:   3.07 kB
dist/assets/resumes-BXGCYq20.js                             11.95 kB │ gzip:   2.95 kB
dist/assets/routes-Cnzfrxno.js                              17.83 kB │ gzip:   4.55 kB
dist/assets/table-C-ullytY.js                               47.50 kB │ gzip:  12.53 kB
dist/assets/index-CzY5fs6K.js                              578.58 kB │ gzip: 195.39 kB

[plugin builtin:vite-reporter] 
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 1.97s
```

### 1.3 `cd backend && bun run typecheck` — exit `0`

```
$ tsc --noEmit
```

### 1.4 Auxiliary read-only commands (no mutating endpoint, no server start)

| Command | Exit status | Purpose |
|---|---|---|
| `git status --short` | `0` | hygiene / uncommitted work |
| `git check-ignore -v <path>` (per path) | `0` | confirm ignore rules |
| `grep` sweeps for `fetch(`, `localStorage`, `sessionStorage`, `indexedDB`, `process.env`, `.parse(`, `prisma`, file writes, `/api/jobs/:id` | `0` | static boundary checks |
| `git show HEAD:<file>` | `0` | compare pre-refactor response shapes |

### 1.5 Re-verification (post-fix) — Sun Nov 29 2026

Read-only re-check of the **two HIGH findings only**. Frontend gates were **not** re-run because frontend source was unchanged. No service, DB, `.env`, `.wwebjs_auth`, `selected_jids.json`, mutating endpoint or live WhatsApp session was touched. No tests were run (no test script exists).

| Command | Exit status | Result |
|---|---|---|
| `cd backend && bun run typecheck` | `0` | PASS |
| `git check-ignore -v` on the four credential paths | `0` | all four now ignored |
| `git status --short` | `0` | credential paths no longer listed; `whatsapp-worker/.gitignore` now modified |

```
$ tsc --noEmit

EXIT_STATUS=0
```

```
=== check-ignore ===
whatsapp-worker/.wwebjs_auth                  whatsapp-worker/.gitignore:4:.wwebjs_auth/	whatsapp-worker/.wwebjs_auth
whatsapp-worker/.wwebjs_cache                 whatsapp-worker/.gitignore:5:.wwebjs_cache/	whatsapp-worker/.wwebjs_cache
whatsapp-worker/auth_info                     whatsapp-worker/.gitignore:6:auth_info/	whatsapp-worker/auth_info
whatsapp-worker/selected_jids.json            whatsapp-worker/.gitignore:7:selected_jids.json	whatsapp-worker/selected_jids.json
backend/data/app.db                           backend/.gitignore:40:data/	backend/data/app.db
=== tracked? ===
whatsapp-worker/selected_jids.json            NOT_TRACKED
whatsapp-worker/auth_info/creds.json          NOT_TRACKED
whatsapp-worker/.wwebjs_auth                  NOT_TRACKED
whatsapp-worker/.wwebjs_cache                 NOT_TRACKED
=== git status --short (relevant excerpt) ===
 M whatsapp-worker/.gitignore
 ... (no `?? whatsapp-worker/.wwebjs_auth/`, `.wwebjs_cache/`, `auth_info/` or `selected_jids.json` entries)
EXIT_STATUS=0
```

---

## 2. Findings in severity order

### HIGH-1 — `GET /api/jobs` response envelope — ✅ RESOLVED

- **Fix verified:** `backend/src/modules/jobs/jobs.routes.ts:29` now reads `res.json({ jobs: await listJobs(status) });`.
- **Contract match:** `backend/src/services/jobs.service.ts:48` still returns `JobDTO[]`; the route wraps it as `{ jobs: [...] }`, matching `backend/src/types/job.ts:33` (`JobListResponse = { jobs: JobDTO[] }`) and the frontend consumer at `frontend/src/lib/api.ts:29-30` (`data.jobs`) plus `frontend/src/lib/api.ts:34-38` (`getJob` → `fetchJobs()` → `jobs.find(...)`). Re-run `cd backend && bun run typecheck` → exit `0`.
- **Original defect (history):** before the fix the route returned a bare array, so `data.jobs` was `undefined` — `JobsPage` rendered empty and the typed `$jobId` loader threw. `git show HEAD:backend/src/modules/jobs/jobs.routes.ts` had the original `res.json({ jobs });`.
- **Owning agent:** **backend** (`backend/src/**`) — fix delivered; no further action required. Frontend was not changed.

### HIGH-2 — Live WhatsApp credentials / session / selected JIDs — ✅ RESOLVED

- **Fix verified:** `whatsapp-worker/.gitignore:3-7` now contains `# Live WhatsApp credentials / session state / selected channels — never commit.` followed by `.wwebjs_auth/` (`:4`), `.wwebjs_cache/` (`:5`), `auth_info/` (`:6`) and `selected_jids.json` (`:7`).
- **Evidence:** `git check-ignore -v` now attributes all four paths to `whatsapp-worker/.gitignore:4-7` (see §1.5). `git status --short` (exit `0`) no longer lists any of them; `git ls-files --error-unmatch` reports `NOT_TRACKED` for `selected_jids.json`, `auth_info/creds.json`, `.wwebjs_auth/` and `.wwebjs_cache/`. `backend/data/app.db` remains ignored by `backend/.gitignore:40`.
- **Original risk (history):** before the fix these paths appeared as `??` in `git status --short` and `git check-ignore -v` said **NOT IGNORED**, so `git add -A` could have staged live credentials. Disk inspection was metadata-only; file contents were never opened.
- **Owning agent:** **backend** (owns `whatsapp-worker/**`) — fix delivered; no further action required.
- **Not a defect:** no live session was started during QA; QA never opened these files.

### LOW-1 — Forwarding-only service wrapper in the worker

- `whatsapp-worker/src/services/status.ts:5-6` — `readStatus()` only returns `getWorkerStatus()` from `./state`. The file adds no logic and is a pure passthrough, inconsistent with the otherwise meaningful service split.
- **Owning agent:** backend. Either let `control-api.ts` import `getWorkerStatus()` directly or move real snapshot logic into `status.ts`.

### LOW-2 — Unused duplicate/example UI modules

- `frontend/src/components/ui/alert.tsx` — unused; the app imports `frontend/src/components/reui/alert.tsx` (`connection-panel.tsx:7`, `jobs-board.tsx:7`). Two alert implementations remain.
- `frontend/src/components/examples/c-alert-1.tsx` — unused example component.
- **Owning agent:** frontend (delete or consolidate).

### LOW-3 — Vite starter leftovers (pre-existing, explicitly noted)

- `frontend/src/App.tsx`, `frontend/src/App.css`, `frontend/src/assets/hero.png`, `frontend/src/assets/react.svg`, `frontend/src/assets/vite.svg` are unreferenced; `frontend/src/main.tsx:29-35` mounts `RouterProvider` directly.
- **Owning agent:** frontend (cleanup only).

### LOW-4 — Bundle size warning

- `dist/assets/index-CzY5fs6K.js` = **578.58 kB** (gzip 195.39 kB) exceeds Vite's 500 kB threshold. Route-level chunks are correctly split, so this is the shared vendor graph, not a hierarchy failure.
- **Owning agent:** frontend (optional `manualChunks` / lazy-load follow-up).

### LOW-5 — oxlint warnings (non-blocking)

- 100 warnings total, exit `0`. 8 are in app source (listed below), 92 are in `.agents/skills/stageshow/**` tooling/skill files and are unrelated to this refactor.
- App-source warnings:
  - `frontend/src/routes/jobs/$jobId.tsx:18` — `react(only-export-components)`
  - `frontend/src/routes/__root.tsx:13` — `react(only-export-components)`
  - `frontend/src/components/applications/application-table.tsx:51` — `react(incompatible-library)`
  - `frontend/src/components/jobs/status-badge.tsx:3` — `react(only-export-components)` (exported `STATUS_BADGE` const from a component file)
  - `frontend/src/components/jobs/jobs-table.tsx:121` — `react(incompatible-library)`
  - `frontend/src/components/ui/button.tsx:66` — `react(only-export-components)`
  - `frontend/src/components/ui/tabs.tsx:89` — `react(only-export-components)`
  - `frontend/src/components/ui/badge.tsx:48` — `react(only-export-components)`
- **Owning agent:** frontend for the 8 `src/**` warnings; skill directory warnings are tooling-owned.

### INFO-1 — Frontend `Job` type omits `updatedAt` (pre-existing)

- `frontend/src/types/job.ts:6-19` has no `updatedAt`, while `backend/src/types/job.ts:11-14` sends it and `backend/src/services/jobs.service.ts:58-63` spreads it. This omission also existed in `git show HEAD:frontend/src/lib/api.ts`, so it was **not introduced** by the refactor. No runtime impact; worth aligning per `AGENTS.md:28`.

### INFO-2 — `bun start` script / pre-existing user work

- `whatsapp-worker/package.json:7` is `"start": "bun --watch index.ts"`, matching `AGENTS.md:13` watch mode. `git show HEAD:whatsapp-worker/package.json` had `"bun index.ts"`, but `whatsapp-worker/package.json` is listed as pre-existing uncommitted user work. **Left untouched, not counted as a defect.**
- Likewise untouched, per `AGENTS.md:55`: `backend/src/app.ts`, `frontend/src/routes.tsx` (now a compatibility shim at `frontend/src/routes.tsx:1-3`), `whatsapp-worker/bun.lock`, `whatsapp-worker/index.ts`, `backend/src/modules/resume/`.

---

## 3. Pass checklist

### A. Frontend hierarchy

| Check | Status | Evidence |
|---|---|---|
| `src/hooks/` present | ✅ | `use-applications.ts`, `use-job-filter-worker.ts`, `use-jobs.ts`, `use-jobs-url-state.ts`, `use-resumes.ts`, `use-whatsapp.ts` |
| `src/components/ui`, `reui`, `react-bits`, feature dirs | ✅ | `components/ui/*`, `components/reui/alert.tsx`, `components/react-bits/SplitText.tsx`, `components/{jobs,applications,resumes,whatsapp,layout,examples}/` |
| `src/routes/` + generated `routeTree.gen.ts` | ✅ | `routes/{__root,index,applications,resumes,whatsapp,jobs/$jobId}.tsx`; `routeTree.gen.ts:11-137`; `routes.tsx:1-3` is only a shim |
| `src/pages/` | ✅ | 5 pages; routes pass only the route param to `JobDetailPage` |
| `src/store/` — ALL stores, no `lib/store.ts` duplication | ✅ | `store/{index,ui-store,whatsapp-store,resume-store}.ts`; `frontend/src/lib/store.ts` shows `D` in `git status`; no other store module |
| `src/types/` shared; `lib/api.ts` imports/re-exports | ✅ | `types/index.ts:1-6`; `lib/api.ts:1-20` |
| `src/idb/AGENTS.md` + `db.ts` / `persistence.ts` | ✅ | `idb/AGENTS.md:1-26`; `db.ts:31-49` uses `openDB` only; `persistence.ts:11-63` is the only subscribe→persist bridge; hydration in `main.tsx:10-21` before mount |
| `src/workers/` | ✅ | `job-filter.worker.ts:1-8` pure message handler; `job-filter.shared.ts:4-28` pure transform; typed payloads in `types/worker.ts` |
| `public/sw.js` | ✅ | `main.tsx:23-27` PROD-only; `sw.js:24-30` excludes non-GET, cross-origin, `/api/*`, `/sw.js`; `sw.js:33-47` network-first without stale error substitution |
| Zod search schemas on routes | ✅ | `routes/index.tsx:8-17` (`z.object(...).catch/default` + `stripSearchParams`). Other routes have no search params, so none needed. `$jobId` uses explicit `parseInt` + `notFound()` (`routes/jobs/$jobId.tsx:9-10,20-21`) |
| Typed `$jobId` params + typed Links | ✅ | `routeTree.gen.ts:49,56,118-124`; `jobs-cards.tsx:55-58`, `jobs-table.tsx:98-101` use `to="/jobs/$jobId"` + `params={{jobId: …}}`; `tsc -b` passes |
| Loaders via `ensureQueryData` | ✅ | All 5 routes: `index.tsx:19`, `jobs/$jobId.tsx:11`, `applications.tsx:8`, `resumes.tsx:8`, `whatsapp.tsx:8` |
| `defaultPreload: 'intent'` | ✅ | `router.tsx:15` |
| Pending / error / not-found boundaries | ✅ | `router.tsx:19-20` defaults; `routes/__root.tsx:10` `notFoundComponent`; per-route `pendingComponent`/`errorComponent` on all 5 routes |
| Auto code splitting + router plugin before react plugin | ✅ | `vite.config.ts:9` — `tanstackRouter({autoCodeSplitting: true})` then `react()` then `tailwindcss()`; build emitted per-route chunks |
| Zero raw `fetch(` in components/pages/hooks | ✅ | `grep` sweep: no matches outside `lib/api.ts` (all calls at `lib/api.ts:27-128`) |
| No `localStorage` / `sessionStorage` / raw `indexedDB` | ✅ | `grep` sweep: no matches in `frontend/src` |
| SW PROD-only + no `/api/*` caching | ✅ | `main.tsx:23-27`, `sw.js:24-30` |
| No forwarding-only props / prop drilling >2 levels | ✅ | Feature components are prop-free and read hooks/stores directly (`pages/*` render leaves); only leaf props are `StatusBadge.status` and the route→page `jobId`. See LOW-1 for a worker-side passthrough function. |

### B. Backend / worker hierarchy

| Check | Status | Evidence |
|---|---|---|
| `backend/src/types/`, `validation/`, `services/` exist | ✅ | `types/{index,job,application,resume}.ts`; `validation/{index,parse,job,application,resume}.ts`; `services/{jobs,applications,resume}.service.ts` |
| Route handlers thin — no `.parse`, no prisma, no file writes | ✅ | `grep` in `backend/src/modules/**/*.routes.ts`: zero matches; validation via `parseOrThrow` (`validation/parse.ts:9-14`), DB in services, fs in `services/resume.service.ts:2,16-17,25-29` |
| `generated/prisma` untouched | ✅ | No diff in `git status`; ignored by `backend/.gitignore:34,40`; `tsc --noEmit` resolves it |
| `process.env` only in config files | ✅ | Backend: only `backend/src/config/env.ts:18`. Worker: only `whatsapp-worker/src/config/env.ts:2-6` (config file) |
| Mount order in `app.ts` intact | ✅ | `backend/src/app.ts:41-47` — health, jobs, applications, resume, `notFound`, `errorHandler` |
| No new `/api/jobs/:id` | ✅ | `grep` across backend/worker/frontend: zero matches; `lib/api.ts:33-39` reuses the list endpoint |
| Worker `index.ts` thin | ✅ | `whatsapp-worker/index.ts:1-9` — imports only, startup order preserved |
| Worker services split | ✅ | `src/services/{client,channels,control-api,forwarding,jids,state,status}.ts`, `src/{config,validation,types}/` |
| `bun start` script unchanged | ✅ | `whatsapp-worker/package.json:7` = `bun --watch index.ts`, matches `AGENTS.md:13` (see INFO-2 for HEAD diff) |
| Control API routes + `/status` shape preserved | ✅ | `control-api.ts:18-59` — OPTIONS, GET `/status`, POST `/refresh`, `/channels/add-by-link`, `/channels`, `/logout`; `state.ts:48-54` returns `{connected, qr, selectedJids, channels}` matching `frontend/src/types/whatsapp.ts:8-13` |
| No live session started | ✅ | No server/worker process was started during QA |

### C. Safety / hygiene

| Check | Status | Evidence |
|---|---|---|
| `git status --short` reviewed | ✅ | §1.5 re-verification + post-fix Appendix B (exit `0`) |
| Live WhatsApp credentials ignored | ✅ | HIGH-2 **RESOLVED** — `whatsapp-worker/.gitignore:4-7`; `git check-ignore -v` confirms all four ignored, `git status --short` no longer lists them, `git ls-files` says `NOT_TRACKED` |
| `backend/data/app.db` must never be committed | ✅ | Ignored by `backend/.gitignore:40` (`data/`), confirmed untracked by `git ls-files`; present on disk but not staged |
| `.env` files | ✅ | `backend/.env` exists and is ignored by `backend/.gitignore:19`; root/frontend/worker `.env` absent. None were read or modified |
| Pre-existing user work untouched | ✅ | `backend/src/app.ts`, `frontend/src/routes.tsx`, `whatsapp-worker/{bun.lock,index.ts,package.json}`, `backend/src/modules/resume/` — observed, not edited, not treated as defects |
| Unused Vite starter files noted | ✅ | LOW-3 |
| Bundle >500 kB warning noted | ✅ | LOW-4 |
| oxlint warnings noted | ✅ | LOW-5 / Appendix A |

---

## 4. Verdict (post re-verification)

**PASS WITH WARNINGS** — both HIGH findings are **RESOLVED** and re-verified read-only (§1.5): `GET /api/jobs` again returns the `{ jobs: [...] }` envelope expected by `frontend/src/lib/api.ts:29-38`, and the live WhatsApp credential paths are ignored by `whatsapp-worker/.gitignore:4-7` and absent from `git status --short`. Backend typecheck re-ran clean (`exit 0`); the earlier frontend gates remain green (`lint 0`, `build 0`) and were not re-run because frontend source is unchanged. Remaining warnings are the original LOW/INFO items only.

### Fix handoff / status (QA did not patch anything)

| Priority | Owner | File:line | Status / action |
|---|---|---|---|
| HIGH-1 | backend | `backend/src/modules/jobs/jobs.routes.ts:29` | ✅ **RESOLVED** — `res.json({ jobs: await listJobs(status) })` verified against `frontend/src/lib/api.ts:29-38` |
| HIGH-2 | backend | `whatsapp-worker/.gitignore:4-7` | ✅ **RESOLVED** — four credential paths ignored, untracked, absent from `git status --short` |
| LOW-1 | backend | `whatsapp-worker/src/services/status.ts:5-6` | Optional: remove passthrough or add real snapshot logic |
| LOW-2 / LOW-3 / LOW-5 | frontend | `components/ui/alert.tsx`, `components/examples/c-alert-1.tsx`, `App.tsx`, `App.css`, `assets/*`, 8 `src/**` lint sites | Optional cleanup |
| LOW-4 / INFO-1 | frontend | `vite.config.ts`, `types/job.ts:6-19` | Optional chunk split; align `updatedAt` |

---

## Appendix A — full `cd frontend && bun run lint` warning list (exit `0`, 100 warnings)

```
$ oxlint
src/routes/jobs/$jobId.tsx:18:10: warning react(only-export-components): Fast refresh only works when a file only exports components. Move your component(s) to a separate file.
src/routes/__root.tsx:13:10: warning react(only-export-components): Fast refresh only works when a file only exports components. Move your component(s) to a separate file.
src/components/applications/application-table.tsx:51:17: warning react(incompatible-library): Use of incompatible library help: This API returns functions which cannot be memoized without leading to stale UI. To prevent this, by default React Compiler will skip memoizing this component/hook. However, you may see issues if values from this API are passed to other components/hooks that are memoized
src/components/jobs/status-badge.tsx:3:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
src/components/jobs/jobs-table.tsx:121:17: warning react(incompatible-library): Use of incompatible library help: This API returns functions which cannot be memoized without leading to stale UI. To prevent this, by default React Compiler will skip memoizing this component/hook. However, you may see issues if values from this API are passed to other components/hooks that are memoized
src/components/ui/button.tsx:66:18: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/scripts/class-clash-core.mjs:48:81: warning eslint(no-useless-escape): Unnecessary escape character '[' help: Replace `\[` with `[`.
.agents/skills/stageshow/scripts/class-clash-core.mjs:48:95: warning eslint(no-useless-escape): Unnecessary escape character '[' help: Replace `\[` with `[`.
src/components/ui/tabs.tsx:89:52: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/teaching/scenes.tsx:5:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
src/components/ui/badge.tsx:48:17: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/kit/motion/Count.tsx:125:26: warning react(immutability): Cannot reassign variable after render completes help: Reassigning `fromRight` after render has completed can cause inconsistent behavior on subsequent renders. Consider using state instead
.agents/skills/stageshow/kit/motion/Count.tsx:63:8: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/controls/Button.tsx:42:22: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/controls/Button.tsx:43:13: warning react-hooks(exhaustive-deps): React Hook useLayoutEffect has missing dependencies: 'icon', and 'open' help: Either include it or remove the dependency array.
.agents/skills/stageshow/teaching/continuity.tsx:9:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/teaching/relationships.tsx:11:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/kit/motion/Collapse.tsx:50:17: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Collapse.tsx:78:80: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Collapse.tsx:79:43: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/controls/Field.tsx:40:26: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/controls/Field.tsx:46:36: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/controls/Field.tsx:46:35: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/controls/Field.tsx:66:23: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/controls/Field.tsx:66:23: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/examples/choreography/index.tsx:24:23: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/examples/choreography/index.tsx:90:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/teaching/style.tsx:10:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/teaching/text-settle.tsx:7:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/kit/code.tsx:59:72: warning react(immutability): Cannot reassign variable after render completes help: Reassigning `n` after render has completed can cause inconsistent behavior on subsequent renders. Consider using state instead
.agents/skills/stageshow/teaching/edges.tsx:7:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/teaching/composition.tsx:5:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/scripts/film-checks.mjs:838:9: warning eslint(no-unused-vars): Variable 'svgOnly' is assigned a value but never used. Unused variables should start with a '_'. help: Did you mean to use this variable?
.agents/skills/stageshow/teaching/details.tsx:10:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/teaching/details.tsx:222:5: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/cursor.tsx:96:17: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/kit/motion/Expand.tsx:51:18: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Expand.tsx:51:46: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Fly.tsx:41:16: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Fly.tsx:42:13: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Fly.tsx:43:31: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/playground/viewer.tsx:6:10: warning react(only-export-components): Fast refresh only works when a file only exports components. Move your component(s) to a separate file.
.agents/skills/stageshow/playground/viewer.tsx:26:125: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/playground/viewer.tsx:26:204: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/playground/viewer.tsx:64:5: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/playground/viewer.tsx:26:234: warning react-hooks(exhaustive-deps): React Hook useMemo has unnecessary dependency: revision help: Either include it or remove the dependency array.
.agents/skills/stageshow/examples/wikipedia/index.tsx:257:32: warning react(jsx-key): Missing "key" prop for element in array.
.agents/skills/stageshow/examples/wikipedia/index.tsx:296:29: warning react(jsx-key): Missing "key" prop for element in array.
.agents/skills/stageshow/kit/phone.tsx:1:85: warning eslint(no-unused-vars): Identifier 'useLayoutEffect' is imported but never used. help: Consider removing this import.
.agents/skills/stageshow/kit/motion/Follow.tsx:134:17: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/kit/motion/Follow.tsx:26:9: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Follow.tsx:121:79: warning react-hooks(exhaustive-deps): React Hook useLayoutEffect has a complex expression in the dependency array. help: Extract the expression to a separate variable so it can be statically checked.
.agents/skills/stageshow/kit/motion/Connector.tsx:66:5: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/keys.tsx:16:14: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/examples/dynamic-island/index.tsx:91:7: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/examples/dynamic-island/index.tsx:91:94: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/examples/dynamic-island/index.tsx:91:41: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/examples/dynamic-island/index.tsx:108:73: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Swap.tsx:22:11: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Swap.tsx:26:51: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Swap.tsx:76:7: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/motion/Popover.tsx:26:17: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Popover.tsx:27:38: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Popover.tsx:27:37: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Popover.tsx:27:17: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Popover.tsx:27:83: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/motion/Popover.tsx:22:22: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/motion/Roll.tsx:22:35: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/motion/Roll.tsx:66:23: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/motion/Roll.tsx:94:7: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/motion/Roll.tsx:158:26: warning react-hooks(exhaustive-deps): React Hook useLayoutEffect has a complex expression in the dependency array. help: Extract the expression to a separate variable so it can be statically checked.
.agents/skills/stageshow/kit/motion/Roll.tsx:149:9: warning react-hooks(exhaustive-deps): React Hook useLayoutEffect has a missing dependency: 'variant' help: Either include it or remove the dependency array.
.agents/skills/stageshow/examples/annotations/index.tsx:76:17: warning react-hooks(exhaustive-deps): React Hook useMemo has missing dependencies: 'start', 'finish.height', 'start.width', 'finish', 'start.height', and 'finish.width' help: Either include it or remove the dependency array.
.agents/skills/stageshow/examples/annotations/index.tsx:78:6: warning react-hooks(exhaustive-deps): React Hook useMemo has unnecessary dependency: compact help: Either include it or remove the dependency array.
.agents/skills/stageshow/examples/ai-chat/index.tsx:6:3: warning eslint(no-unused-vars): Identifier 'States' is imported but never used. help: Consider removing this import.
.agents/skills/stageshow/examples/cursor-morph/cursor-morph.tsx:74:26: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/examples/cursor-morph/cursor-morph.tsx:117:31: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/examples/cursor-morph/cursor-morph.tsx:117:50: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/examples/cursor-morph/cursor-morph.tsx:117:77: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/examples/cursor-morph/cursor-morph.tsx:117:106: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/messages.tsx:55:16: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/messages.tsx:55:41: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/messages.tsx:140:7: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/messages.tsx:140:41: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/messages.tsx:141:12: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/messages.tsx:134:19: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/messages.tsx:217:203: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/examples/annotations/composed.tsx:13:5: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/examples/spotify/index.tsx:1:117: warning eslint(no-unused-vars): Identifier 'Play' is imported but never used. help: Consider removing this import.
.agents/skills/stageshow/kit/chart.tsx:32:17: warning react(only-export-components): Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components.
.agents/skills/stageshow/kit/chart.tsx:196:10: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/stage.tsx:121:12: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/stage.tsx:139:11: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/stage.tsx:142:11: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/stage.tsx:155:10: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/stage.tsx:159:10: warning react(refs): Cannot access refs during render help: React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected
.agents/skills/stageshow/kit/stage.tsx:268:5: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/stage.tsx:413:7: warning react(set-state-in-effect): Calling setState synchronously within an effect can trigger cascading renders help: Effects should synchronize React with external systems. Calling setState synchronously inside an effect starts another render and is usually unnecessary. Derive the value during render, initialize state directly, or update it from the event that caused the change. Use an effect only when synchronizing with an external system.
.agents/skills/stageshow/kit/stage.tsx:530:7: warning eslint(no-unused-expressions): Expected expression to be used help: Consider using this expression or removing it
.agents/skills/stageshow/kit/stage.tsx:535:7: warning eslint(no-unused-expressions): Expected expression to be used help: Consider using this expression or removing it
```

> Warning counts from the captured run: `TOTAL=100`, `SRC=8`, `.agents/skills/stageshow=92`.

## Appendix B — `git status --short` (post-fix, exit `0`)

Pre-fix snapshot had four `?? whatsapp-worker/{.wwebjs_auth/,.wwebjs_cache/,auth_info/,selected_jids.json}` entries; those are gone after the `whatsapp-worker/.gitignore:4-7` fix (see §1.5).

```
 M .gitignore
 M backend/src/app.ts
 M backend/src/modules/applications/applications.routes.ts
 M backend/src/modules/jobs/job-scorer.ts
 M backend/src/modules/jobs/jobs.routes.ts
 M frontend/.oxlintrc.json
 M frontend/bun.lock
 M frontend/index.html
 M frontend/package.json
 M frontend/public/favicon.svg
 M frontend/src/index.css
 M frontend/src/lib/api.ts
 D frontend/src/lib/store.ts
 M frontend/src/main.tsx
 M frontend/src/routes.tsx
 M frontend/tsconfig.app.json
 M frontend/vite.config.ts
 M skills-lock.json
 M whatsapp-worker/.gitignore
 M whatsapp-worker/bun.lock
 M whatsapp-worker/index.ts
 M whatsapp-worker/package.json
?? .agents/
?? .claude/
?? .opencode/
?? AGENTS.md
?? backend/src/modules/resume/
?? backend/src/services/
?? backend/src/types/
?? backend/src/validation/
?? docs/
?? frontend/.agents/
?? frontend/components.json
?? frontend/public/apple-touch-icon.png
?? frontend/public/favicon-32x32.png
?? frontend/public/favicon.ico
?? frontend/public/sw.js
?? frontend/skills-lock.json
?? frontend/src/components/
?? frontend/src/hooks/
?? frontend/src/idb/
?? frontend/src/lib/query-client.ts
?? frontend/src/lib/query-options.ts
?? frontend/src/lib/utils.ts
?? frontend/src/pages/
?? frontend/src/routeTree.gen.ts
?? frontend/src/router.tsx
?? frontend/src/routes/
?? frontend/src/store/
?? frontend/src/types/
?? frontend/src/workers/
?? whatsapp-worker/src/
```
