# shared

This folder has the types that more than one feature uses, such as `Id`, `Result` and `Page`.

`page.ts` has the page size and cursor for lists. `supabase/signed-in.ts` changes the current user into an id or an `unauthenticated` failure.

`npm run db:types` generates `database.types.ts`. Never edit it. CI fails when it is out of date.

`supabase/` has these items:

- the cookie session client
- the session refresh that the root `proxy.ts` uses
- the validated `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` settings

Every Supabase call stops after 5 seconds (`supabase/fetch.ts`). Every server function stops after 10 seconds (`deadline.ts`). One page render reads the user and the user's profile only one time. The session refresh runs only when a session cookie is present. It never runs for paths with a file extension or below `_next`.

`ui/` has the presentation components. Import them from `ui/index.ts`:

- `AppShell`, `Button`, `Card`
- `TextField`, `TextAreaField`, `SelectField`, `CheckboxField`
- `FormError`, `FormStatus`, `EmptyState`, `Pagination`
- `ProblemList`, `ProblemCard`, `RewardBadge`, `StatusBadge`
- `FilterBar` (a GET form)
- `ApplicationList`, `ApplicationItem`
- `ConfirmButton`

`AppShell` also renders the footer with the links to `/terms` and `/privacy`.

`ConfirmButton` is a disclosure that needs no script. It shows a destructive submit button. Put it inside the form that it submits.

A user can click any part of a `ProblemCard`, so put no other interactive content in it. `AppShell` renders `<main>`, so the pages inside it must not. Design tokens and all styles are in `app/globals.css`. There is only a light theme, with WCAG AA contrast.

`use-form-action.ts` sends a form to a server action, and React does not clear the typed values. `form-data.ts` reads form fields. `app/error.tsx` uses `error-screen.tsx`.

## Rate limits

The database applies these limits to each account, for each period of 24 hours before now. Thus direct REST calls have the same limits. A refused request has the error `PT429` (HTTP 429, `rate-limited`).

| Action | Limit |
|---|---|
| Post a problem | 30 |
| Apply | 30 |
| Pick a developer, one problem | 3 |
| Pick a developer, all problems | 30 |
| Send a report (`06-moderation`) | 10 |

An `after insert` trigger counts the rows. It first takes a lock for the account and action. Thus parallel requests cannot pass the limit. SQL that has no signed-in user (dashboard, seeds) has no limit. Cancel has no limit of its own, because each cancel needs a pick.

## Hosted steps

Also apply the Auth settings in `context/01-accounts.md`.

1. Apply the migrations before you deploy code that needs them. Run `npx supabase link --project-ref <ref>`, then `npx supabase db push`.
2. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` (an `sb_secret_` key) in the Vercel production environment. Without the secret key, production treats accounts as unconfigured.
3. Set up a custom SMTP server. Then, in the Supabase dashboard, open Authentication, Rate Limits. Set the number of emails for each hour. It starts low (30 for each hour at the time of writing), and each sign up sends an email. Also check the limit of the SMTP provider.
4. Set up the security check in this sequence.
   - In the Cloudflare dashboard, make a Turnstile widget in Managed mode. Add the host name of the site. Do not add `localhost`.
   - Set `TURNSTILE_SITE_KEY` in the Vercel production environment, then deploy.
   - Only then, turn on CAPTCHA protection in Supabase with the secret key (`context/01-accounts.md`). If you turn it on first, nobody can sign in.
5. Make sure that pg_cron runs. Do these checks in the SQL editor.
   - `select jobname, active from cron.job;` must show `settle-jobs` and `prune-cron-history` as active.
   - `select status, return_message from cron.job_run_details order by runid desc limit 5;` must show recent successful runs.

The system does not apply job deadlines while pg_cron is stopped.

## Check the deployed site

`tests/e2e/launch.e2e.ts` does the full path through the pages. With `npm run test:e2e`, it makes new accounts on the local stack. With `E2E_BASE_URL`, it signs in to a deployed site.

1. On the deployed site, sign up one business account and one developer account. Finish both.
2. Set `E2E_BASE_URL`, `E2E_BUSINESS_EMAIL`, `E2E_BUSINESS_PASSWORD`, `E2E_DEVELOPER_EMAIL` and `E2E_DEVELOPER_PASSWORD`.
3. Run `npx playwright test launch --project=phone`.

Turnstile detects a program that controls a browser. Thus this run cannot sign in to a site that uses real Turnstile keys. To do the run, set the Cloudflare test keys (site key `1x00000000000000000000AA` in Vercel, secret `1x0000000000000000000000000000000AA` in Supabase), deploy, run, then set the real keys again. During this time, the site has no protection against programs.

The run does not test sign up, because it cannot read the email of a deployed site. Each run adds one completed job with a title that starts with "Launch check". Members can see it, and no button deletes it.

`playwright.config.ts` also builds and starts a local server for this run, so port 3000 must be free. To stop that, the owner must change the config.
