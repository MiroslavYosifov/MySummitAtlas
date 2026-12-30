# Architecture

Summit is one Next.js App Router application in `web/`, backed by Supabase Auth and PostgreSQL. The browser loads a single server-rendered page (`/`) and navigates with hash routes such as `#engineering/project-sim~roadmap`.

## Folders

| Folder in `web/` | Contents |
|---|---|
| `src/client/` | React components and hooks. See [Client](#client) |
| `src/server/` | Request handlers, authentication, validation, database access, Labs AI and recovery. Each API has a corresponding `src/server/<area>/api.ts` |
| `src/shared/` | Record schemas in `records/`, API requests and answers in `contracts/`, rules for tasks, lessons and planning in `domain/`, defaults, limits, supported languages and routing rules |
| `src/app/` | Next.js layout, server-rendered page and route entry points. Route files export handlers and declare Next.js options |
| `public/` | Fonts, icons, images and generated Monaco assets |
| `tests/` | Node test suites with PGlite for database tests |
| `scripts/` | Copies Monaco into `public/monaco` before `dev` and `build` |

Supabase configuration and SQL migrations are in `supabase/` at the repository root.

## Import rules

ESLint checks imports in `web/eslint.config.mjs`.

- `app` connects the client and server. The file `src/proxy.ts` exports the session proxy and its matcher.
- `client` and `server` may each import from their own layer and `shared`.
- `shared` stays independent of React, browser storage, Next.js handlers and the database.

The `@/` alias resolves to `web/src/`. Use it between layers and use relative imports inside each layer.

For example, `src/client/api/workspace.ts` calls `/api/workspace`. Next.js exposes the handlers through `src/app/api/workspace/route.ts`. The implementation in `src/server/workspace/api.ts` checks the session and validates writes. Both layers use the record types in `src/shared/workspace/`.

### Client

Imports go one way: `workspace → sections → core → ui → shared`. ESLint rejects the opposite direction.

| Folder in `src/client/` | Contents |
|---|---|
| `workspace/` | The shell: menu, header, Home, search, the open page (`useRoute`) and keyboard shortcuts |
| `learning/`, `labs/`, `knowledge/`, `projects/`, `boards/`, `editors/`, `recovery/` | One section or feature each |
| `resources/` | The action menu, pin and editor that records of every section share. `handlers.ts` lists what each kind of record can do. `Collection.tsx` is the page of the knowledge base and of labs, with filters and folders |
| `core/` | What every section shares: the records (`useWorkspace`), navigation, links, focus and forms for records |
| `ui/` | Components that know nothing about records |
| `api/` | Every request to the server. `fetch` is not allowed elsewhere |
| `i18n/`, `styles/` | Translations and date formats, and CSS |

`core/useWorkspace.ts` saves records one at a time. Merging an answer into the state is in `core/workspaceState.ts`, and rules such as repeating and dependent tasks are in `src/shared/domain/tasks.ts`. Keep both free of React, so tests can call them directly.

A failed request throws `ApiFailure` with the code from the contract. Any other error means that the connection broke.

### Server

Handlers use `src/server/http/` for every request. `guard.ts` checks the content type, origin and body size, and `respond.ts` sets the private response headers. Check trust first, then the session, then the body. Do not repeat these checks in a handler.

Each server area has three parts. Handlers read the request and choose the response. Services such as `workspace/service.ts` hold the rules. Repositories hold every SQL statement for one table and accept a database or an open transaction, so one service can combine several of them under the owner lock. ESLint rejects query builders outside `db/` and files named `*repository.ts`.

One-time changes to existing accounts are listed in `src/server/workspace/upgrades.ts`. Each one saves a marker record so that it runs once.

Services report expected failures by throwing `Refusal` from `src/server/refusal.ts` with a code and the message for the user.

Handlers get the account from `requestOwner(req)` or `requestUser(req)` in `src/server/auth/session.ts`. Another way to sign in, such as a token from a mobile app, needs a change only there.

### Records and contracts

`src/shared/records/` holds one Zod schema for each kind of record, and the TypeScript types are derived from it. `src/shared/contracts/` holds the requests and answers of each API. The browser imports only types from both folders, and ESLint checks this.

A failed API request answers with `{ code, error }`. The codes and their statuses are in `contracts/errors.ts`. Clients decide by the code. Never rename a code. The text in `error` may change. A streamed answer reports a failure in its last event, because its status was already sent.

To add a type of card:

1. Add it to `cardKinds` in `src/shared/workspace/catalog.ts` with its section, names, colour and statuses. Lists, menus and validation read this table.
2. Add translations of its names in `src/client/i18n/translations.json`.
3. If it has fields of its own, add them to `records/card.ts` and to the forms in `src/client/knowledge/`.

To add a new kind of record, write its schema in `records/` and add it in `records/entry.ts`. Allow deleting it in `contracts/workspace.ts`.

### Folders

Records in the knowledge base are kept in `folder` records (`card.folder`), and labs in `lab` records (`topic.labId`). A record is in at most one folder. A record without a folder is shown in the "Default" folder, which is never saved. Deleting a folder moves its records there.

`src/client/core/folders.ts` holds the rules. A new record added from a course or lesson, or an unfiled one that is later linked to it, goes to the folder whose `ref` is that course. Each course has one folder per section, made when it does not exist. Folders with a lesson in `ref` are from an earlier version; they stay, but nothing is added to them automatically. Links never move a record that is already in a folder.

### Introduction

A new account has one short path from `server/workspace/first-path.ts`, so the map on Home starts with a peak. Nothing opens by itself. The "Туториал" button opens the video from `client/film/`: in the header on a wide screen, first on Home on a phone.

`client/tutorial/` is a guided mission to Mars that a person can start from the settings. `Tutorial.tsx` runs any `Journey` from `types.ts`: an ordered list of steps with a page, a highlighted control and a condition that finishes the step. `tutorial/mars/` holds the only journey. The code loads only while the introduction runs.

- Controls are found by `data-tutorial-id`. Keep the attribute when you move a highlighted control.
- The usual forms open with prepared content through `core/tutorial.ts`. Records are saved like any other, when the person saves the form.
- Progress is the optional `tutorial` field of the profile record. Every record made on the way has the session in its ID, so a retry updates the same record and cleanup finds only these records.
- `initialize-tutorial.ts` hides the virtual defaults from new accounts. Older accounts keep their records.
- `client/film/` plays the video on the public page and, through `FilmDialog.tsx`, from the "Туториал" button. It is a recording of the real app: `node scripts/film/record.mjs [bg|en|ko] [wide|tall]` starts the client and the server handlers on a disposable database, uses them like a visitor and writes `public/film/` and `chapters.json`. Run it again after a visible change of the interface. The typed texts and the prepared AI answer are in `scripts/film/story.mjs`. It needs Chrome and ffmpeg.

### AI

`src/server/ai/` runs every AI request. `openai.ts` is the only file that knows the provider. `budget.ts` reserves the highest possible cost and records the final one. `run.ts` connects them. An interrupted request keeps its reservation and is never retried automatically.

To add an AI feature:

1. Add the schema of its request to `src/shared/contracts/labs.ts`.
2. Write a file next to the data it uses that exports an `AIFeature`: that schema, the prompt, and how to read the reply. `src/server/labs/lesson.ts` is the simplest example.
3. Call `settle` exactly once in `finish`, before returning or refusing. If the reply is saved, settle in the same transaction.
4. Add the feature to `src/server/ai/features.ts` under its `op`.

Stylesheet order in `src/app/page.tsx` matters because later files override earlier ones. Modules that access credentials use `server-only`. Database tests import the underlying storage, validation and Labs logic directly.

## Requests

| Route | Purpose |
|---|---|
| `/` | Sign-in form or the workspace |
| `/auth/sign-up`, `/auth/confirm` | Email registration and confirmation |
| `/auth/sign-in`, `/auth/sign-out` | Supabase session cookies |
| `/api/workspace` | Load, sync and save workspace records |
| `/api/plan` | Load and save the built-in Simulation Editor project |
| `/api/labs` | Lab canvases, versions, AI generation and usage |
| `/api/recovery` | Archives, trash, record versions and drafts |

`src/proxy.ts` refreshes the session and redirects old `/workspace` and `/simulator-editor` links.

## Data

Tables live in the PostgreSQL schema `summit`, which the Supabase Data API does not expose. Every row is scoped by `owner`, the Supabase user ID.

| Table | Contents |
|---|---|
| `plans` | The Simulation Editor project, as JSON with a revision |
| `workspace_entries` | One JSON record per app, project, course, card, lab, topic, board or profile. Null data marks a deleted default |
| `lab_canvases` | Canvas source versions, conversation and the picture for the lab card |
| `lab_usage` | AI spending per request |
| `workspace_recovery` | Trash, earlier versions and drafts |

Default records come from `src/shared/workspace` and `src/server/plan/seed.ts` and are merged with saved rows when read.

Keep these guarantees when changing writes:

- Every write checks a `version` or `revision` and returns 409 on conflict.
- Multi-record writes go through `writeWorkspace` in `src/server/db/transaction.ts`, which locks per owner.
- Mutations reject cross-origin requests and pass Zod validation.
- Labs previews run in a sandboxed iframe without network access. Do not loosen its sandbox or content security policy.
