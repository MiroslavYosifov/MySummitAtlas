# Summit — migration snapshot (2026-12-25)

Read-only export of saved version 21 of **Simulation Editor Planner / Summit**, whose latest source is commit `b16cbb026246827f8a5dfe3d6c9fb05cab31fd18`. The live Site remains unchanged. This package is a source snapshot and migration handoff, not an already-converted independent app.

## Contents

- `source/`: all 213 tracked files, exactly as in the verified Git commit, including original README, package lock, application, CSS, SQL migrations, tests, and 22 tracked assets under `public/`. No Git credentials or ignored build/install state.
- `database/schema.sql`: five tables, reconstructed losslessly by concatenating the four committed migrations in order. The original migration SQL and Drizzle metadata are also present. This is the committed schema, not a direct inspection of the live D1 database.
- `database/EXPORT_STATUS.md`: limits and steps for obtaining the user data. **No production rows were retrieved**; there is deliberately no empty dump pretending to be a backup.
- `docs/`: architecture, dependencies, runtime coupling, env names, migration plan, assets and verification.
- `tools/backup_to_sqlite.py`: optional local conversion of an authenticated Summit-2 export into a new SQLite database. It does NOT connect to live Sites or perform deployment.

## Run the original locally (portable Cloudflare Workers emulator)

1. Install Node.js >=22.13.0 and npm. From this archive enter `source/`.
2. Install exact locked dependencies: `npm run install:ci` (uses npm ci). If unavailable, try `npm ci --workspaces=false` with the original lockfile. Do not silently downgrade prerelease or unavailable packages.
3. Run `npm run build` to generate `dist/server/wrangler.json`.
4. Apply **each** committed migration once, in order, against the local binding (not production). Example Bash loop:

```bash
for f in drizzle/0000_*.sql drizzle/0001_*.sql drizzle/0002_*.sql drizzle/0003_*.sql; do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$f" || exit 1
done
```

   Windows users can run the same command individually for each of the four files. Do not replay an already applied migration.
5. Run `npm run dev`, open `http://127.0.0.1:5173`. The portable profile is the default in a clean clone. The development identity fallback is `local-preview`; simulated sign-in is available via `/signin-with-chatgpt?return_to=/` with `local_seedy`. Pick one identity consistently, as data are owner-scoped. The Labs development route explicitly uses `local-preview` and disables paid calls regardless of secrets; when testing Labs, avoid mixing identity namespaces.
6. Import the authenticated backup using Settings → Trash and archive → Import JSON, if available, after selecting the desired local owner (archive format details in `database/EXPORT_STATUS.md`). Use only a disposable local DB for initial tests. The built-in restore is merge/upsert based, not a byte-for-byte reconstruction. The optional helper outputs an ordinary SQLite DB for migration work, not the internal Miniflare file layout.

Original instructions: `source/README.md`. `npm start` starts the built Wrangler Worker locally but does not supply production sign-in. Do not run deployment commands. Package installation, compilation, and live UI were not executed as part of this read-only export; the above is the original source's documented workflow, not a tested independent deployment.

## Independent hosting (next phase)

Keep the original code snapshot intact. Create a separate working branch/repository and follow `docs/MIGRATION.md`. You can keep Vinext/Workers + D1 outside ChatGPT Sites with your own bindings and auth, or move to Next.js/Node plus SQLite/Postgres and replace Cloudflare-specific persistence and auth. In both paths use a server-verified identity and own secrets. Do not expose the source's legacy ChatGPT identity headers as trusted public request headers. No changes were made to the Site or remote Git branch.
