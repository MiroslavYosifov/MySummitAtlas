# MySummitAtlas

Summit is a Next.js App Router application with Supabase Auth and PostgreSQL. The application lives in `source/`. Supabase CLI configuration and versioned SQL migrations live in `supabase/`.

## Local development

Use Node.js 24, npm, and Docker. From the repository root, start the local Supabase stack and copy the template:

```powershell
npx supabase start
npx supabase status
Copy-Item .env.example source/.env.local
```

In `source/.env.local`, set `DATABASE_URL` to the local database connection string, `SUPABASE_URL` to the local API URL, and `SUPABASE_PUBLISHABLE_KEY` to the local publishable key. Supabase applies the migrations when it starts a fresh local database. Application tables live in the `summit` schema, outside the schemas exposed by the Supabase Data API.

Register with an email address and password. Open the confirmation email in local Supabase Mailpit and follow the link in the browser you used to register. You can also create a confirmed test account in local Supabase Studio under **Authentication → Users**.

```powershell
cd source
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open `http://127.0.0.1:3000`. Sign in with the local account. Summit loads its starter workspace on first sign-in. The dev script copies the pinned Monaco assets for same-origin serving. Labs saves and previews canvases locally. Live OpenAI calls are disabled in Next.js development mode.

## Validation

From `source/`:

```powershell
node ./node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false
node --test 'tests/*.test.mjs'
npm run build
```

The tests apply the PostgreSQL migration to a disposable database using PGlite. GitHub Actions runs these checks against `main` and pull requests targeting it.

## Hosting

The Vercel project root is `source/`. Use separate Supabase projects for staging and production, each with its own Vercel environment variables. Enable email signup with email confirmation in Supabase Auth, set the Site URL to the deployment’s public origin, and allow that origin’s `/auth/confirm` URL under Redirect URLs. Use the pooled PostgreSQL connection for deployed requests and the Supabase migration tooling for schema changes. Keep database and provider credentials on the server. Production runs at `https://mysummitatlas.com` with DNS at Cloudflare.

Supabase’s built-in email service limits confirmation delivery to project team addresses. Configure custom SMTP in each hosted project that needs to serve other addresses. [Supabase Auth SMTP settings](https://supabase.com/docs/guides/auth/auth-smtp)

For hosted PostgreSQL TLS verification, set `DATABASE_SSL_CA` to the PEM certificate downloaded from Supabase **Database → Settings → SSL Configuration**. Summit uses that CA to verify the pooler's certificate and hostname. [Supabase SSL configuration](https://supabase.com/docs/guides/platform/ssl-enforcement)

Summit accepts archive imports up to 32 MiB. Large files upload directly to the private `summit-recovery` bucket created by the Supabase migrations. Archive downloads stream through Vercel. [Vercel Function limits](https://vercel.com/docs/functions/limitations)

### Production release

1. Apply the migrations to the dedicated production Supabase project. Verify the Auth Site URL, redirect allowlist, and confirmation email settings before testing registration.
2. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL`, and `DATABASE_SSL_CA` in the production Vercel project. Keep the Git integration disconnected when deploying through the workflow below.
3. Configure the GitHub `production` environment to allow deployments from `main` and set `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` as environment variables. The Vercel CLI OIDC policy grants deploy access to `.github/workflows/production.yml` on `main` for the production project. Run **Deploy Summit production** from **Actions** on `main`. It validates the release commit and obtains a short-lived credential before deploying. Apply any new production database migrations before running the workflow.
4. Verify sign-in, save and reload, and archive recovery on the production `.vercel.app` URL. Add `mysummitatlas.com` to that Vercel project, use Vercel's exact DNS values in Cloudflare, then set the Supabase Auth Site URL to `https://mysummitatlas.com`. Verify sign-in and persistence again on the final domain.

The original Sites v21 export is preserved at Git commit `83f6dcf`. The `database/` SQL and the export notes under `docs/` describe that historical snapshot. For the Supabase deployment, use the PostgreSQL migrations under `supabase/migrations/`.
