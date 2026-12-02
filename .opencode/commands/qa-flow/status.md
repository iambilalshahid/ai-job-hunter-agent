---
description: Report current QA flow status from the sheet and activity digest
---

Invoke the `qa-requirement-loop` skill. Read the tracker sheet first: `debug_sheet_info()`, `get_frontend_bugs_online({only_open:false})`, `get_status_list()`. Also read `docs/qa/agent-activity.md` and `docs/qa/<topic>.md` notes when present. Never rely on chat memory.

Reply with a compact table: id, owner, status, gate result, one-line evidence. Then list counts per status, blockers, open handoffs, and the next action. Only `Verified` rows are done. Keep it short.

$ARGUMENTS
