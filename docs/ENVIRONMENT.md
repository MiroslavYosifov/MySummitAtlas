# Environment variables and bindings

Production environment revision 4, verified via Sites metadata. Only key names and flags are included.

| Name | Type | Purpose |
|---|---|---|
| `OPENAI_API_KEY` | Secret runtime string | Server-side authorization for OpenAI Models and Responses requests. Never client-side. |
| `LABS_OWNER_EMAIL` | Secret runtime string | Case-insensitive allowlist for paid Labs access; not the durable data identity. |
| `DB` | D1 database binding | Required for all persistent storage. Not a string env var. |
| `BUCKET` | Optional R2 binding | Type declaration only; manifest `r2: null`. No active R2 bucket declared. |
| `CONNECTORS` | Request-scoped platform binding | Starter connector middleware and local preview simulation; no declared app connector in current manifest. |
| `NODE_ENV` | Framework variable | Development identity behavior; paid generation explicitly disabled in development route. |

Future standalone-only names (proposed, not present in the current production list): `DATABASE_URL` (if Postgres), `AUTH_SECRET`, `APP_ORIGIN` and OIDC provider credentials if chosen, and object storage credentials only if durable files are implemented. Use an untracked `.env.local` / `.dev.vars` for local secrets depending on runtime. Do not put keys in `NEXT_PUBLIC_*`, logs, ZIP, browser local storage, Git or source. Runtime build helpers have optional `SITES_*`, proxy, npm and Wrangler settings; these are tooling controls, not secrets needed by product features.
