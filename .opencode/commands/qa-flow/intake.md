---
description: Add new bugs/modules to the QA sheet as Open rows, then wait for start
---

Invoke the `qa-requirement-loop` skill and follow `references/low-cost-split.md` Phase 0 only. Do not spawn any dev or QA agent.

Read `docs/qa/agent-activity.md`, then read the tracker sheet with `debug_sheet_info()`, `get_frontend_bugs_online({only_open:false})` and `get_status_list()`. From the items below, append at most 10 rows to worksheet `Admin bug report` using `scripts/sheet_append.py` with ids `JA-NNN`, status `Open`, module, sub-module, name, description, problem type, owner if known, screenshot URL, and 2-4 best/worst/edge cases in `comment`. Never overwrite an existing row; skip duplicates.

Read the rows back and reply with only: ids added, ids skipped as duplicates, and `waiting for /qa-flow/start`. Do not implement anything yet.

Items:

$ARGUMENTS
