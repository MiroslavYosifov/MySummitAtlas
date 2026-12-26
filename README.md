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

Create a confirmed test account with email and password in local Supabase Studio under **Authentication → Users**. Summit uses administrator-provisioned accounts. Set the user's `full_name` metadata if you want a name in the workspace greeting.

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

The planned Vercel project root is `source/`. Use separate Supabase projects for preview and production, each with its own Vercel environment variables. In each hosted project, enable email sign-in and disable public signup in Supabase Auth. Use the pooled PostgreSQL connection for deployed requests and the Supabase migration tooling for schema changes. Keep database and provider credentials on the server. Production is planned for `https://mysummitatlas.com` with DNS at Cloudflare.

For hosted PostgreSQL TLS verification, set `DATABASE_SSL_CA` to the PEM certificate downloaded from Supabase **Database → Settings → SSL Configuration**. Summit uses that CA to verify the pooler's certificate and hostname. [Supabase SSL configuration](https://supabase.com/docs/guides/platform/ssl-enforcement)

Large archive transfers need a hosted transfer path before release. Summit accepts archive imports up to 32 MiB locally. For Vercel, use a private Supabase Storage upload for large imports and stream archive downloads so the existing size limits can be preserved. [Vercel Function limits](https://vercel.com/docs/functions/limitations)

The original Sites v21 export is preserved at Git commit `83f6dcf`. The `database/` SQL and the export notes under `docs/` describe that historical snapshot. For the Supabase deployment, use the PostgreSQL migrations under `supabase/migrations/`.
