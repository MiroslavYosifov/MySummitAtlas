# Production records — export status

**Not retrieved.** The Sites connector exposes metadata, Git source and redacted environment names, but no direct hosted D1 SELECT/SQL export or R2 object listing tool. The current credential for Git is not a D1 credential. The source does contain an authenticated export endpoint: `GET /api/recovery?backup`. It resolves `identity()` from the signed-in visitor. A browser navigation reached the OpenAI sign-in screen; no authorized visitor session was available in that browser. Do not spoof identity headers or use a service-access token as a user identity (it does not supply one).

## Obtain the actual current user content without changes

1. In your own signed-in browser, open https://simulation-editor-planner.ampleturaco64.chatgpt.site/ .
2. Open Settings → Trash and archive (`Настройки · Кошче и архив`) → Download archive (`Изтегли архив`). This runs the read-only backup GET and downloads `summit-YYYY-MM-DD.json`.
3. Alternatively, in the same authenticated browser visit https://simulation-editor-planner.ampleturaco64.chatgpt.site/api/recovery?backup and save the complete JSON response. A 409 means the snapshot changed between reads; retry after edits have settled. No write operation is needed.
4. Keep that JSON private (it can include personal notes and AI conversations); supply it to Codex or attach it here if further conversion is desired. Do not commit it to a public Git repository.

## What the actual backup format contains

The implementation is `source/app/api/recovery/route.ts`, `archive.ts`, and `source/app/workspace/Recovery.tsx`. The response is `{stamp, format: "Summit-2", workspace, simPlan, canvases}`. `workspace` is the materialized list of current entries, including defaults plus saved overrides; `simPlan` is the materialized plan; `canvases` contains card, canvas UUID, title, source versions, selected/next version and conversation turns. The backup checks a data stamp before and after the read. It is owner-scoped, not a raw database snapshot.

| Table | Included via application backup? | Lost details / alternatives |
|---|---|---|
| `plans` | Logical plan | Original owner ID, revision and updated missing; source seed may be materialized if no persisted row. |
| `workspace_entries` | Current materialized entries | Original versions, timestamps, deleted/tombstone records missing; default entries may reappear if absent from the archive and not explicitly tombstoned on import. GET `/api/workspace` provides materialized library and versions, not complete raw rows. |
| `lab_canvases` | Canvas payloads and titles | Original SQL revision/timestamp missing; history inside JSON survives. |
| `lab_usage` | No | Ledger per request, reservation, timestamp and cost not included. Must obtain a raw D1 dump via authorized hosting administration if available; do not assume past spend was zero. |
| `workspace_recovery` | No | Trash, card versions, deleted task/canvas copies, drafts. Read-only recovery listing and individual retrieval can extract visible items (`GET /api/recovery`, `?versions=<ref>`, `?id=<id>`), but listings limited to 500 and drafts not generally discoverable. Full raw export requires platform-supported D1 access or a separately approved authenticated export capability. |

No gross row counts or actual user values have been inferred from seed files. A real dump must be obtained through an authorized data source; future approved export endpoint should be strictly read-only, scoped to authenticated owner, paginated, with explicit inclusion of tombstones/usage/recovery, consistency checks, and safe file handling. Do not export other users' data. The user expressly requested no deployment in this phase, so no endpoint has been added.

## Optional offline conversion

After obtaining the true backup, run from the migration package root with Python 3.9+:

```bash
python tools/backup_to_sqlite.py summit-2026-12-25.json summit-local.sqlite --owner my-new-owner-id
```

This produces a **fresh standalone SQLite file** from the logical export, with generated timestamps and revision=1. It is not a Miniflare-managed DB or PostgreSQL import and does not modify the source Site. Optional explicit `--tombstone app-example` is for known removed default entries only. Validate the real backup with the source Zod validators before use; the helper only checks basic format/duplicates and SQL integrity. It leaves inaccessible tables empty and cannot preserve their prior state. Test with your real archive and review counts before migration.
