---
description: Start dev and QA sessions for the given JA row ids
---

Invoke the `qa-requirement-loop` skill and follow `references/low-cost-split.md` Phases 1-3. This is the explicit `start` trigger.

Read `docs/qa/agent-activity.md` and the tracker sheet (`get_frontend_bugs_online({only_open:false})`, `get_status_list()`). Select only these ids: $ARGUMENTS

Group by owner/problem type, cap at 10 rows. Spawn one fresh per-owner dev session (`frontend` / `backend`) with only its assigned row numbers, description, screenshot, expected behaviour, `file:line` if known, gate command, and exact status to write. Devs write up to `Devdone` / `Server Done` and append cause/evidence/reason to `comment`, plus one entry to the activity digest at the moment of the change.

After dev reports, spawn one fresh `qa` session with only those row numbers and gates. QA re-runs gates, checks evidence, moves rows to `Verified` or `Re-Open` with verbatim `get_status_list()` values, and appends its digest entry.

Report to the lead only a compact table: id, owner, final status, gate exit, one-line evidence. List `Re-Open` or blocked rows separately with owner and next action. No raw transcripts.
