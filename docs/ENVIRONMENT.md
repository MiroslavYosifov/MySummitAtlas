# Environment variables

Copy `.env.example` to `source/.env.local` for development. Set the same names in Vercel for deployed environments. All of them are read on the server only; do not add a `NEXT_PUBLIC_` prefix.

| Name | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string. Use the pooled connection when deployed. |
| `DATABASE_SSL_CA` | Hosted only | PEM certificate used to verify the database's TLS certificate and hostname. |
| `SUPABASE_URL` | Yes | Supabase API URL, used for authentication and large archive uploads. |
| `SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable key. |
| `OPENAI_API_KEY` | No | Enables AI generation in Labs. Ignored in development mode. |
| `LABS_OWNER_EMAIL` | No | The only account allowed to make paid Labs requests. |

The production workflow also needs `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` as GitHub environment variables and `VERCEL_TOKEN` as an environment secret.
