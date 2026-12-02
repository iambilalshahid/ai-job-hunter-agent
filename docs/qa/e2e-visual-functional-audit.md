# End-to-End Visual & Functional Audit (2026-12-01)
Date: 2026-12-01
Tooling: Built-in `browser` subagent (`http://localhost:5173` at `1440x900` and `390x844`, Light & Dark themes). Note: Playwright MCP failed to initialize (`/opt/google/chrome/chrome` not found).

## Passed Checks
- **Global Chrome (Desktop & Copy):** Zero occurrences of `"Groq"` across all routes; Light/Dark theme toggle works cleanly and persists.
- **`/settings`:** Clean in Light & Dark at `1440x900` and `390x844`. No Language/RTL card, no Extracted Skills editor, no duplicate `"Dark dark"` text, no raw storage keys (`ai-job-agent:theme`).
- **`/applications`:** Clean in Light & Dark at `1440x900` and `390x844`; 3 summary cards stack cleanly on mobile; empty state `"No applications sent yet"`.
- **`/resumes`:** Unified Active Resume view, History drawer opens/closes cleanly, zero broken `<img>` tags.

## Findings

| ID | Severity | Owner | Route | Observed | Expected | Status |
|---|---|---|---|---|---|---|
| QA-012 | CRITICAL | backend / frontend | `/` (Jobs) | `GET /api/jobs` returns `{"items":[...]}` while `frontend/src/lib/api.ts:37` reads `data.jobs` (`undefined`), crashing `/` into ErrorBoundary (`["jobs","ALL"] data is undefined`) at `1440x900` & `390x844`. Blocks pagination, Master-Detail, VLM, Scam, and Apply checks. | `GET /api/jobs` and `fetchJobs()` must agree on `{ jobs: [...] }` (per `AGENTS.md`) or `{ items: [...] }`. | OPEN |
| QA-013 | MEDIUM | frontend | Global (`390x844`) | `<nav>` overflows horizontally (`499.53px` vs `390px`), clipping `Resumes` mid-word and pushing `Settings` offscreen. | Navbar wraps or scrolls cleanly within `390px` mobile viewport with zero clipped links. | OPEN |
| QA-014 | MEDIUM | frontend | `/whatsapp` | `Connection Status` shows `"Waiting for QR"` above a blank `180x180` skeleton square even when WhatsApp worker (`localhost:4001`) is offline (`ERR_CONNECTION_REFUSED`); `Monitored Channels` shows `0 Selected` while button says `Save Channels (4)`. | Show explicit offline/disconnected state instead of infinite skeleton, and sync selected count with button label. | OPEN |
| QA-015 | LOW | frontend | `/resumes` | `Primary Role` & `Intro & Role Summary` are empty and `Experience` shows `Not detected` (no experience timeline/company logos/initials visible). | Render extracted timeline/logos or clear empty-state guidance when resume has no parsed experience. | OPEN |

## Verdict
**FAIL** (Blocked by `QA-012` CRITICAL crash on `/`).
