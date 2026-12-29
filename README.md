# MySummitAtlas

Summit is a Next.js App Router application with Supabase Auth and PostgreSQL. The Next.js project lives in `web/` and its application code lives in `web/src/`. Supabase CLI configuration and versioned SQL migrations live in `supabase/`.

## Local development

Use Node.js 24, npm, and Docker. From the repository root, start the local Supabase stack and copy the template:

```powershell
npx supabase start
npx supabase status
Copy-Item .env.example web/.env.local
```

In `web/.env.local`, set `DATABASE_URL` to the local database connection string, `SUPABASE_URL` to the local API URL, and `SUPABASE_PUBLISHABLE_KEY` to the local publishable key. Supabase applies the migrations when it starts a fresh local database. Application tables live in the `summit` schema, outside the schemas exposed by the Supabase Data API.

Register with an email address and password. Open the confirmation email in local Supabase Mailpit and follow the link in the browser you used to register. You can also create a confirmed test account in local Supabase Studio under **Authentication → Users**.

```powershell
cd web
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open `http://127.0.0.1:3000`. Sign in with the local account. A new account starts empty and offers the Mission to Mars introduction. The dev script copies the pinned Monaco assets for same-origin serving. Labs saves and previews canvases locally. Live OpenAI calls are disabled in Next.js development mode.

## Validation

Run these commands from `web/`.

```powershell
node ./node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false
node --test 'tests/*.test.mjs'
npm run build
```

The tests apply the PostgreSQL migration to a disposable database using PGlite. GitHub Actions runs these checks for pull requests targeting `main` and before publishing a push to `main` in staging.

## Hosting

Set **Root Directory** to `web` in both Vercel projects. Use separate Supabase projects for staging and production, each with its own Vercel environment variables. Enable email signup with email confirmation in Supabase Auth, set the Site URL to the deployment’s public origin, and allow that origin’s `/auth/confirm` URL under Redirect URLs. Use the pooled PostgreSQL connection for deployed requests and the Supabase migration tooling for schema changes. Keep database and provider credentials on the server. Production runs at `https://mysummitatlas.com` with DNS at Cloudflare.

Supabase’s built-in email service limits confirmation delivery to project team addresses. Configure custom SMTP in each hosted project that needs to serve other addresses. [Supabase Auth SMTP settings](https://supabase.com/docs/guides/auth/auth-smtp)

For hosted PostgreSQL TLS verification, set `DATABASE_SSL_CA` to the PEM certificate downloaded from Supabase **Database → Settings → SSL Configuration**. Summit uses that CA to verify the pooler's certificate and hostname. [Supabase SSL configuration](https://supabase.com/docs/guides/platform/ssl-enforcement)

Summit accepts archive imports up to 32 MiB. Large files upload directly to the private `summit-recovery` bucket created by the Supabase migrations. Archive downloads stream through Vercel. [Vercel Function limits](https://vercel.com/docs/functions/limitations)

### Deploy staging and promote to production

1. Develop on a feature branch and open a pull request to `main`. If it includes a new SQL migration, apply it to the staging Supabase project before merging.
2. A push or merge to `main` triggers **Deploy Summit staging**. It runs the checks, publishes to [staging](https://mysummitatlas-staging.vercel.app), and records the commit and run ID in the Actions summary. Copy the run ID from the deployment you test. Verify the new behavior and any affected sign-in, persistence, or archive flows.
3. If the selected release includes new SQL migrations, apply them to the production Supabase project before approving the deployment.
4. Open **Deploy Summit production** in GitHub Actions and select **Run workflow** on `main`. Enter the staging run ID and check **Approve deployment to mysummitatlas.com**. Leave approval unchecked to verify the run without publishing.
5. After a successful deployment, check the change at [mysummitatlas.com](https://mysummitatlas.com).

Production checks out the commit recorded by the selected staging run. Later pushes to `main` can publish new staging versions while the selected release is being reviewed. Each Vercel project builds that source with its own environment settings.

Keep the Vercel Git integrations disconnected. The GitHub `staging` and `production` environments allow deployments from `main` and each holds its own `VERCEL_PROJECT_ID` and `VERCEL_ORG_ID`. A separate Vercel CLI OIDC policy authorizes each workflow for its Vercel project. Store Supabase and OpenAI credentials in the corresponding Vercel project.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the folder structure and import rules, and [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) for environment variables.
