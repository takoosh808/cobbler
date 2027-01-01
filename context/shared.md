# shared

This folder has the types that more than one feature uses, such as `Id`, `Result` and `Page`.

`trades.ts` has the trade lists and their names. The database type `trade` and `public.check_account_trade` must agree with it.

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

`AppShell` also renders the logo, and the footer with the slogan and the links to `/terms` and `/privacy`. Its `layout="home"` removes the column width.

`JobProgress` shows the steps as ink marks on a brush line, with a lantern at the current step. Each step names an action that comes next, so a current step is not done. The payment step of a completed job is done only if both persons confirmed. The job list and the job page use it. A cancelled job has no steps.

`ConfirmButton` is a disclosure that needs no script. It shows a destructive submit button. Put it inside the form that it submits.

A user can click any part of a `ProblemCard`, so put no other interactive content in it. `AppShell` renders `<main>`, so the pages inside it must not. Design tokens and all styles are in `app/globals.css`. There is only a light theme, with WCAG AA contrast. There are no animations.

The images are in `public/brand/`. The font is `app/fonts/newsreader.woff2`, which `app/layout.tsx` loads with `next/font/local`. It has the weights 300 to 700 and a fixed optical size of 24, to keep the file small. Its license is `public/brand/newsreader-license.txt`.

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

Image uploads have a limit of 40 (`context/08-page-images.md`).

An `after insert` trigger counts the rows. It first takes a lock for the account and action. Thus parallel requests cannot pass the limit. SQL that has no signed-in user (dashboard, seeds) has no limit. Cancel has no limit of its own, because each cancel needs a pick.

Sign up, sign in and email requests also have a limit for each visitor address (`context/01-accounts.md`).

## Hosted steps

Also apply the Auth settings in `context/01-accounts.md` and the image steps in `context/08-page-images.md`.

1. Apply the migrations before you deploy code that needs them. Run `npx supabase link --project-ref <ref>`, then `npx supabase db push`.
2. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` (an `sb_secret_` key) in the Vercel production environment. Without the secret key, production treats accounts as unconfigured.
3. Set up a custom SMTP server. Then, in the Supabase dashboard, open Authentication, Rate Limits. Set the number of emails for each hour. It starts low (30 for each hour at the time of writing), and each sign up sends an email. Also check the limit of the SMTP provider.
4. Set up the security check in this sequence.
   - In the Cloudflare dashboard, make a Turnstile widget in Managed mode. Add the host name of the site. Do not add `localhost`.
   - Set `TURNSTILE_SITE_KEY` in the Vercel production environment, then deploy.
   - Do not turn on CAPTCHA protection before the deploy. If you turn it on first, nobody can sign in.
   - After the deploy, turn on CAPTCHA protection in Supabase with the secret key (`context/01-accounts.md`).
   - Do the check below. Then sign in on the site.
### Check that CAPTCHA is on

Run this command with the URL and the publishable key of the hosted project.

```sh
curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Content-Type: application/json" \
  -d '{"email":"nobody@example.com","password":"wrong-password"}'
```

The answer must contain `captcha_failed`. If it contains `invalid_credentials`, CAPTCHA is off.

Then add `"gotrue_meta_security":{"captcha_token":"XXXX.DUMMY.TOKEN.XXXX"}` to the data and run the command again. The answer must also contain `captcha_failed`. If it contains `invalid_credentials`, Supabase still has a test secret.

5. Make sure that pg_cron runs. Do these checks in the SQL editor.
   - `select jobname, active from cron.job;` must show `settle-jobs`, `prune-cron-history` and `prune-auth-requests` as active.
   - `select status, return_message from cron.job_run_details order by runid desc limit 5;` must show recent successful runs.

The system does not apply job deadlines while pg_cron is stopped.

## Check the deployed site

`tests/e2e/launch.e2e.ts` does the full path through the pages. With `npm run test:e2e`, it makes new accounts on the local stack. With `E2E_BASE_URL`, it signs in to a deployed site.

1. On the deployed site, sign up one business account and one developer account. Finish both.
2. Set `E2E_BASE_URL`, `E2E_BUSINESS_EMAIL`, `E2E_BUSINESS_PASSWORD`, `E2E_DEVELOPER_EMAIL` and `E2E_DEVELOPER_PASSWORD`.
3. Run `npx playwright test launch --project=phone`.

Turnstile detects a program that controls a browser. Thus this run cannot sign in to a site that uses real Turnstile keys. A test secret accepts only the dummy token, and a real secret refuses it. Thus a change of one key without the other stops all sign-ins. Do the run in this sequence.

1. In Supabase, turn off CAPTCHA protection.
2. In Vercel, set `TURNSTILE_SITE_KEY` to the test site key `1x00000000000000000000AA`, then deploy.
3. Do the run.
4. In Vercel, set the real site key, then deploy.
5. In Supabase, turn on CAPTCHA protection with the real secret key.
6. Do the check that CAPTCHA is on. Then sign in on the site.

From step 1 to step 5, Auth does no CAPTCHA check. Do the steps without a pause.

The run does not test sign up, because it cannot read the email of a deployed site. Each run adds one completed job with a title that starts with "Launch check". Members can see it, and no button deletes it.

`playwright.config.ts` also builds and starts a local server for this run, so port 3000 must be free. To stop that, the owner must change the config.
