# architecture

- `app/`: routes only.
- `src/features/NN-name/`: one folder per feature, public surface in `index.ts`.
- `src/shared/`: cross-feature code.
- `context/`: one file per feature folder, same name.
- `supabase/`: local stack settings and SQL migrations.
- `proxy.ts`: refreshes the session cookie on each request.
- `tooling/eslint/`: local lint rules.
- `tests/`: Vitest. `tests/db/` needs the local Supabase stack: `npm run db:start`, then `npm run test:db`.
