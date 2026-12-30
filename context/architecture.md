# architecture

- `app/`: routes only.
- `src/features/NN-name/`: one folder per feature, public surface in `index.ts`.
- `src/shared/`: cross-feature code.
- `context/`: one file per feature folder, same name.
- `supabase/`: local stack settings and SQL migrations.
- `proxy.ts`: refreshes the session cookie on each request.
- `tooling/eslint/`: local lint rules.
- `tests/`: Vitest. `tests/db/` needs the local Supabase stack: `npm run db:start`, then `npm run test:db`. Sent mail is shown at `http://127.0.0.1:54324`. Right after `db:start`, Auth sends its default emails for a few seconds, so database and end-to-end tests first wait, for at most a minute, until the custom templates are active (`tests/mail.ts`).

## Test limits

- Test each thing once, at the cheapest level that catches it.
- Unit (`tests/`): validation and state, with few boundary cases.
- Database (`tests/db/`): who can read or change what, once per role and action, and each database rule.
- End to end (`tests/e2e/`): complete user journeys only, one per acceptance criterion plus password reset. The phone viewport runs all of them, desktop only those tagged `@desktop`.
- CI allows 2 minutes for unit and database tests together and 5 minutes for end-to-end tests.
- Lint rejects duplicate titles, skipped or focused tests, fixed sleeps and test files over 200 lines.
