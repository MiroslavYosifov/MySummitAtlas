# Environment variables

Copy `.env.example` to `web/.env.local` for development. Set the same names in Vercel for deployed environments. All of them are read on the server only; do not add a `NEXT_PUBLIC_` prefix.

| Name | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string. Use the pooled connection when deployed. |
| `DATABASE_SSL_CA` | Hosted only | PEM certificate used to verify the database's TLS certificate and hostname. |
| `SUPABASE_URL` | Yes | Supabase API URL, used for authentication and large archive uploads. |
| `SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable key. |
| `OPENAI_API_KEY` | No | Enables AI generation in Labs. Ignored in development mode. |
| `LABS_OWNER_EMAIL` | No | The verified account with a $5 monthly AI allowance. Other verified accounts receive $1 each. |

Configure both Labs variables separately for each deployment and redeploy after changes. Without a key, exercises and theory use local tools. Selecting AI and requesting a suggestion sends the chosen material to OpenAI and uses the same monthly allowance as the Labs studio. Review suggestions before applying them.

## Public links and AI usage

Apply `supabase/migrations/20261227000100_public_shares.sql` to each environment before rolling out sharing. Summit stores one published snapshot per owner and target. The share token is in the URL fragment. Anyone with the link can see the snapshot, including exercise answers and current simulation code. The owner can refresh or revoke a link. Revocation prevents new reads but cannot recall copies already downloaded.

Anonymous viewers cannot call AI. Verified users can ask questions or edit temporary copies of a project description, theory or simulation. Temporary edits are held in browser memory. Server-side AI accounting uses the viewer's account ID and the UTC calendar month across all Labs, learning and shared actions. Amounts are estimated USD costs, including pending and uncertain requests. There is no combined spend cap across accounts. Each additional account can consume its own allowance.

The staging and production workflows each use `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` from their matching GitHub environment and authenticate to their Vercel project using OIDC.
