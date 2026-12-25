# Independent migration plan (proposed; no changes deployed)

## Sites / OpenAI-specific coupling

| Coupling | Source | Independent replacement |
|---|---|---|
| ChatGPT Sites project/access policy and hosting/build manifest | `.openai/hosting.json`, Sites Vite plugin | Your own project config, access controls, CI/CD; remove Sites project ID from the adapted app only |
| Dispatch-provided identity and sign-in/out routes | `app/chatgpt-auth.ts`, `app/store.ts`, `WorkspaceSignIn.tsx`, `app/page.tsx` | Server-verified OIDC or Auth.js/session approach; use a stable internal owner ID; ignore client-supplied `oai-authenticated-*` headers |
| Hosted D1 lifecycle and DB binding | `db/index.ts`, `cloudflare-env.d.ts`, `app/api/{workspace,plan,labs,recovery}`, `vite.config.ts` | Own Cloudflare D1 binding (lowest rewrite), or SQLite/Postgres persistence adapter with proper transactions and schema conversion |
| Cloudflare Worker/Vinext execution | `worker/index.ts`, `vite.config.ts`, `scripts/run-framework.mjs`, `cloudflare:workers` imports | Deploy own Worker with own Wrangler configuration or refactor to native Next.js/Node HTTP APIs |
| Sites dev mock auth, preview, output metadata | `scripts/vite/sites-vite-plugin.ts`, `scripts/sites-env*`, `scripts/build-verified.sh`, `scripts/execution-profile.mjs` | Replace build/preview scripts with chosen framework's standard ones; remove or replace mock with dev-only authentication |
| Sites connector contract / preview | `lib/connector-context.ts`, `lib/connectors.ts`, `lib/connector-contract.mts`, `lib/connector-errors.mts`, `components/connector-error.tsx`, `worker/index.ts`, `scripts/connector-preview`, `scripts/vite/connector-preview-plugin.mjs` | Remove unused scaffolding or implement own third-party integrations. Current manifest has no declared connectors and app routes do not directly invoke connector wrappers. |
| OpenAI Models and Responses API | `app/api/labs/ai.ts`, `handler.ts`, `stream.ts`, `app/workspace/studio/models.ts` | Direct API can remain. Set own secret, verify model IDs, pricing/effort and rate limits; preserve SSE and quota handling |
| Hosted secrets | `OPENAI_API_KEY`, `LABS_OWNER_EMAIL` | Configure in own hosting secret manager; key values not exported |
| Legacy redirects | `worker/index.ts`, `app/routes.ts` | Preserve routing via Next middleware/redirects or equivalent Worker handler |
| Legacy Site origin and browser storage | browser localStorage, external links | New domain has different browser storage; migrate desired preferences explicitly; audit hardcoded URLs |

## What will NOT work unchanged on generic Node / Next.js hosting

- `cloudflare:workers` module and `env.DB.prepare().bind().all()`/`batch()` do not exist on generic Node. Drizzle D1 adapter is likewise specific. A database URL alone is insufficient.
- Sites dispatcher injects authenticated identity and serves reserved sign-in/out/callback; your host does not. This blocks SSR and read/write APIs, even with DB data restored. Production auth must be reimplemented and verified server-side. Do not copy raw user headers from a browser.
- D1 creation, SQL migrations and runtime binding injection are controlled by Sites. Independent D1 needs a real database ID, or a new SQL adapter. The placeholder in `vite.config.ts` is not a production database ID.
- Paid AI requires real server configuration plus an authenticated allowed email. The development route intentionally strips payment credentials. ChatGPT subscription/credits are distinct from direct API billing; migration must not depend on a ChatGPT Sites secret.
- Sites-specific connector preview, hosting, publication, access policy, service access and Git synchronization are platform capabilities, not portable app features.
- No active R2 bucket is declared. Any future file store requires explicit new storage; linked external pages are not files owned by Summit.
- Site runtime browser-local preferences are tied to the old origin and will not automatically follow a new hostname. User data is not present in the source snapshot.

## Recommended staged migration

1. Commit the source snapshot into a new **private** Git repository. Keep source unchanged as a reference, create a working branch. Do not copy actual backups or secrets into Git. Obtain the authenticated Summit-2 backup and, if possible, raw user-scoped D1 rows. Verify counts, IDs, JSON payloads, and restore on a disposable DB first.
2. Select deployment: (A) own Cloudflare Worker + D1 retains much of the current code, lowest implementation cost; (B) native Next.js/Node + SQLite (single user) or PostgreSQL (concurrent/multi-user) provides conventional backend stack but requires refactoring all D1 SQL and transactions. For B, preserve current JSON schema first; normalize domain tables later when justified by actual queries. Decide explicitly, not implicitly in an export.
3. Extract `AuthProvider` / server session and `WorkspaceRepository`, `PlanRepository`, `CanvasRepository`, `UsageRepository`, `RecoveryRepository` boundaries. Use a stable internal user ID and map the owner during import. All reads and writes must include that scope. Maintain revision guards, atomic multi-row operations, tombstones, consistent export/import, owner budget enforcement and CSRF controls. For PostgreSQL, adjust SQLite JSON functions, `INSERT OR IGNORE`, and D1 `batch` semantics; reserve budget and check concurrency inside transactions.
4. Keep React components, CSS, fonts, translations, route contracts and feature behavior unchanged where feasible. Preserve Monaco local assets and sandbox/CSP. Replace platform-specific sign-in, redirects and runtime bindings. Keep the existing API payloads so UI migration is small.
5. Reconfigure direct OpenAI API keys; confirm actual model list/rates before paid testing; keep owner gate and app spend cap. If historical usage ledger is unavailable, disable paid calls until the user intentionally chooses how to handle prior month's spending.
6. Import user backup into isolated DB with validation; test counts and content, linked IDs, missing defaults/tombstones, plan counters, labs, current versions, history and locale. Keep an encrypted backup and rollback plan.
7. Test no-auth access, cross-owner isolation, concurrent edits (409), lab-tree deletion/recovery, backup roundtrip, UI screenshots at representative widths, model failure/streaming, API key absent/rejected, and budget reservation/idempotency. Source tests are present in `tests/`; some import `tsx/esm` not explicitly declared in package.json, so test runner dependency may need to be added in the working branch.
8. Only after separately approved deployment, provision independent production resources, import a fresh consistent backup while edits are paused, verify live state, and configure DNS. Keep old Site available until cutover is verified. No cutover or publishing performed here.
