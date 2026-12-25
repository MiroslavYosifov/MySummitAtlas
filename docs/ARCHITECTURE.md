# Current architecture — verified against commit b16cbb0

Summit is a single full-stack React application served from the root `/` (SSR), with hash navigation. The Cloudflare Worker redirects legacy `/workspace` and `/simulator-editor` GET/HEAD paths and legacy task/decision queries to the root/hash route using `app/routes.ts`. `app/page.tsx` loads identity and initial workspace or renders a sign-in gate. `app/workspace/Hub.tsx` coordinates the workspace, navigation, modal views and language/theme/layout; `useWorkspace.ts` coordinates client updates and synchronization. It is not a collection of microservices.

## UI and feature modules

- `app/workspace/`: engineering projects, task/roadmap/decisions/docs, learning courses/lessons, knowledge notes/books/resources, labs/topics/theory/exercises/simulation, personal planning, boards and scheduling, recovery and preferences. `catalog.ts`, `model.ts`, `labTree.ts`, `projectRecords.ts` define the underlying typed records. `i18n.ts` + `translations.json` and CSS preserve the existing Bulgarian/English/Korean UI and visual design. `app/seed.ts` and workspace defaults are initial content, not live records.
- `app/workspace/studio/`: AI Studio, model picker, chat, Monaco editing, generated source comparison/history and preview. HTML preview is isolated inside an opaque-origin scripts-only sandbox with a restrictive CSP (no network, forms, frames or workers); do not weaken in migration.
- `components/ui`: UI component primitives; `public/` static assets; `vendor/` CSS and license. No third-party data provider inferred from external links.

## Server and data flow

Browser → Vinext/React server / API route → auth and input validation → Cloudflare D1 via Drizzle or prepared SQL → SQLite rows.

| Route | Responsibility |
|---|---|
| `GET /` | Protected SSR workspace or sign-in UI |
| `GET /api/workspace` | Load materialized workspace, plan and version map |
| `POST /api/workspace` | Read sync delta based on known versions / account partition |
| `PUT /api/workspace` | Validate entry edits or lab subtree deletion; optimistic concurrency |
| `/api/plan` | Read/write standalone simulation planner, revision check |
| `/api/labs` GET/POST | Canvas list, history and mutation actions; model check, AI send, usage |
| `/api/recovery` GET/POST | Archive GET, recovery lookup, draft/forget/restore writes |

`app/chatgpt-auth.ts` reads Sites-injected headers; `app/store.ts` supplies stable owner identity; `app/workspace/data.ts` reads plan and entries, materializes defaults + saved overrides and derives an account partition SHA-256 prefix. All persisted records scoped by `owner`. Zod validation and same-origin checks protect mutations. Recovery storage uses `D1.batch` with conditional writes and transactional rollback semantics; optimistic `revision`/`version` protects parallel tabs (409). Preserve these invariants after database replacement.

## Data model

Five tables, all declared in `source/db/schema.ts`. Table relationships are logical, with no SQL foreign keys in committed schema:

- `plans`: PK owner; JSON `data` contains existing simulation plan tasks, milestones, decisions, dependencies, counters; revision and updated.
- `workspace_entries`: PK (owner, entry_key); JSON `data` holds discriminated records: app, project, course, profile, lab, topic, card, category, board, graph. Null data is a tombstone; defaults are merged at read time. Tasks/lessons/widgets and references are nested, not separate SQL rows. Topics refer to labId; cards refer to topicId/projectId/lessonRef; graph stores record-link ID pairs.
- `lab_canvases`: PK (owner, card, canvas); title, revision, updated; JSON `data` contains turns and source versions, currentVersion and nextVersion. Cards map to workspace activity IDs.
- `lab_usage`: PK (owner, month, request); started, state, cost in integer microdollars. Atomic reservation and settlement protect monthly limit and duplicate requests. Unknown/provider-timeout reservations are not assumed free.
- `workspace_recovery`: PK (owner,id); ref/kind/title/created/data. Trash, card versions, task and canvas deletions, drafts. Card versions capped at 20 in save logic; UI lists are bounded.

Source migrations `drizzle/0000` through `0003` add these tables. Existing production data cannot be inferred from these files. Browser-local preferences (`summit-language`, collapsed navigation, recent items, model preference, legacy display options) are not necessarily part of JSON backup; some preferences also exist in profile records.

## AI integration

`app/api/labs/route.ts` passes server identity and bindings into `handler.ts`. `ai.ts` constructs Responses payload, validates model/effort, optional attachments/selected source and parses output; `stream.ts` handles server-sent events/output collection. Server directly calls `GET https://api.openai.com/v1/models/{model}` and `POST https://api.openai.com/v1/responses`, using `OPENAI_API_KEY`, not the ChatGPT conversation runtime. Source allowlist: `gpt-6.2-sol`, `gpt-6.3-astra`, `gpt-6.1-terra`, `gpt-6-luna`; default `gpt-6.2-sol` + low effort. These values reflect code; no provider/model availability or current pricing was checked. Cost rates are hardcoded in `studio/models.ts`. Monthly app limit is 5,000,000 microdollars ($5) in `studio/types.ts`; 12 canvases per activity, max 10 retained source versions, max 24 conversation turns, max source 72 KB (UTF-8 enforced in several paths), prompt max 3000 chars. Owner email and secret gate paid access; dev disables it by design. No model invocation made during export.
