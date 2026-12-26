# Architecture

Summit is one Next.js App Router application in `source/`, backed by Supabase Auth and PostgreSQL. The browser loads a single server-rendered page (`/`) and navigates with hash routes such as `#engineering/project-sim~roadmap`.

## Folders

| Folder in `source/` | Contents |
|---|---|
| `app/` | Routes only: the page, layout, `api/*/route.ts` and `auth/*/route.ts` |
| `features/` | React UI, one folder per area. `workspace/` holds the shell and navigation; `shared/` holds reusable components |
| `domain/` | Record types, defaults and rules. No React or database code |
| `server/` | Authentication, database access, request validation, Labs AI and recovery |
| `i18n/` | `t()` and the Bulgarian, English and Korean strings |
| `styles/` | Global stylesheets |
| `tests/` | Node test runner suites; database tests use PGlite |
| `scripts/` | Copies Monaco into `public/monaco` before `dev` and `build` |

Supabase configuration and SQL migrations are in `supabase/` at the repository root.

## Import rules

ESLint enforces these in `source/eslint.config.mjs`:

- `app` may import from every layer.
- `features` may import from `domain` and `i18n`, never from `server`.
- `server` may import from `domain` and `i18n`, never from `features`.
- `domain` may import only from `domain` and `i18n`.

Use `@/` between top-level folders and relative paths inside one.

Two details to keep in mind:

- Stylesheet order in `app/page.tsx` matters, because later files override earlier ones.
- `server/labs/*`, `server/recovery/*` and `server/workspace/validation.ts` are imported directly by tests, so they must not import `server-only`.

## Requests

| Route | Purpose |
|---|---|
| `/` | Sign-in form or the workspace |
| `/auth/sign-in`, `/auth/sign-out` | Supabase session cookies |
| `/api/workspace` | Load, sync and save workspace records |
| `/api/plan` | Load and save the built-in Simulation Editor project |
| `/api/labs` | Lab canvases, versions, AI generation and usage |
| `/api/recovery` | Archives, trash, record versions and drafts |

`proxy.ts` refreshes the session and redirects old `/workspace` and `/simulator-editor` links.

## Data

Tables live in the PostgreSQL schema `summit`, which the Supabase Data API does not expose. Every row is scoped by `owner`, the Supabase user ID.

| Table | Contents |
|---|---|
| `plans` | The Simulation Editor project, as JSON with a revision |
| `workspace_entries` | One JSON record per app, project, course, card, lab, topic, board or profile. Null data marks a deleted default |
| `lab_canvases` | Canvas source versions and conversation |
| `lab_usage` | AI spending per request |
| `workspace_recovery` | Trash, earlier versions and drafts |

Default records come from `domain/workspace` and `domain/plan/seed.ts` and are merged with saved rows when read.

Keep these guarantees when changing writes:

- Every write checks a `version` or `revision` and returns 409 on conflict.
- Multi-record writes go through `writeWorkspace` in `server/db/transaction.ts`, which locks per owner.
- Mutations reject cross-origin requests and pass Zod validation.
- Labs previews run in a sandboxed iframe without network access. Do not loosen its sandbox or content security policy.
