# architecture

- `app/`: routes only.
- `src/features/NN-name/`: one folder for each feature, with its public surface in `index.ts`.
- `src/shared/`: code that features share.
- `context/`: one file for each feature folder, with the same name.
- `supabase/`: local stack settings (with Storage) and SQL migrations.
- `proxy.ts`: refreshes the session cookie on each request.
- `tooling/eslint/`: local lint rules.
- `tests/`: Vitest.

The tests in `tests/db/` need the local Supabase stack. Run `npm run db:start`, then `npm run test:db`. See sent mail at `http://127.0.0.1:54324`.

Immediately after `db:start`, Auth sends its default emails for a few seconds. Thus database and end-to-end tests wait first until the custom templates are active (`tests/mail.ts`). They wait at most one minute.

## Test limits

- Test each item only one time, at the lowest cost level that finds the fault.
- Unit (`tests/`): validation and state, with few boundary cases.
- Database (`tests/db/`): access to read or change data, one time for each role and action. Also test each database rule.
- End to end (`tests/e2e/`): complete user journeys only. Write one for each acceptance criterion, plus one for password reset.
- The phone viewport runs all journeys. The desktop viewport runs those with the tag `@desktop`. Each journey has the tag, because Stage 6 needs all journeys on both.
- CI gives 2 minutes for unit and database tests together, and 5 minutes for end-to-end tests.
- Lint refuses duplicate titles, skipped or focused tests, fixed sleeps and test files of more than 200 lines.
