# Agent handoff notes

Slack-style handoffs between `backend`, `frontend` and `qa` when the work crosses an ownership boundary. The sheet stays authoritative for status; these notes carry the **context** that a fresh chat session does not have.

## How it works

1. The **source agent** writes one note here: `YYYY-MM-DD_<from>_to_<to>_<row-id-or-topic>.md`, e.g. `2026-11-30_backend_to_frontend_JA-014.md`.
2. The same source agent appends one `HANDOFF` entry to `docs/qa/agent-activity.md` naming the note path.
3. In its chat reply, the source agent also pastes a **copy-paste prompt** containing that path, so the lead can move it to the other role's chat verbatim.
4. The **target agent** reads the note, the activity digest and the sheet row itself. It does not ask the lead to repeat the context.
5. Nobody edits another agent's handoff note. Add a new note for a reply or a new handoff.

## Note template

```md
# Handoff: <from> -> <to>

Date: YYYY-MM-DD
Sheet row: JA-NNN (or "none - new work")
Status in sheet: <verbatim get_status_list() value>
Direction: <from> -> <to>

## What changed
- Endpoint / contract / fix: <exact endpoint + response shape, or file:line of change>
- Root cause or reason: <one short paragraph>

## What the receiving agent must do
1. <specific action>
2. <specific action>

## Files to open
- `path/to/file.ts:line`
- `path/to/other.ts:line`

## Evidence
- Gate run: `<exact command> -> exit <n>`
- Screenshot / log / note: <path or "none">

## Constraints
- Own only <target paths>; do not edit <source paths>.
- Do not mark `Verified`; that belongs to QA.
- Open questions / assumptions: <list, or "none">
```

## Copy-paste prompt template (source agent pastes this in its reply)

```text
HANDOFF <from> -> <to>. Read docs/qa/handoffs/<filename>.md first, then docs/qa/agent-activity.md, then sheet row <JA-NNN> via qa-sheet MCP (get_frontend_bugs_online + get_status_list). Implement exactly what the note asks, in your own paths only, run your gate, update your row, append your digest entry, and paste your own handoff prompt if you need to hand back. Do not ask me to repeat context.
```

## Rules

- One note per handoff; never append to another agent's note.
- Always include exact `file:line` and, for API changes, the endpoint plus response shape.
- The note is context, not a status authority. Only the sheet decides status.
- Keep notes short and factual: no credentials, tokens, real customer data or chat transcripts.
