# shared

This folder has the types that more than one feature uses, such as `Id`, `Result` and `Page`.

`trades.ts` has the trade lists and their names. The database type `trade` and `public.check_account_trade` must agree with it.

The pages show each date and time in UTC and say "UTC" (`formatDate` in `03-problems`, `DeadlineNotice` in `05-delivery`).

`page.ts` has the page size and cursor for lists. `supabase/signed-in.ts` changes the current user into an id or an `unauthenticated` failure.

`npm run db:types` generates `database.types.ts`. Never edit it. CI fails when it is out of date.

`supabase/` has these items:

- the cookie session client
- the session refresh that the root `proxy.ts` uses
- the validated `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` settings

Every Supabase call stops after 5 seconds (`supabase/fetch.ts`). Every server function stops after 10 seconds (`deadline.ts`). One page render reads the user and the user's profile only one time. The session refresh runs only when a session cookie is present. It never runs for paths with a file extension or below `_next`. The same proxy shows the not-found page (404) for a path with a broken percent code, such as `/problems/%E0%A4%A`. Without this, Next.js answers with a bare 500. It does not see a path whose last part has a file extension.

`ui/` has the presentation components. Import them from `ui/index.ts`:

- `AppShell`, `Button`, `Card`
- `TextField`, `TextAreaField`, `SelectField`, `CheckboxField`
- `FormError`, `FormStatus`, `EmptyState`, `Pagination`
- `ProblemList`, `ProblemCard`, `RewardBadge`, `StatusBadge`
- `FilterBar` (a GET form)
- `ApplicationList`, `ApplicationItem`
- `ProfileList`, `ProfileCard` (only for the lists of `10-directories`)
- `ConfirmButton`

`AppShell` also renders the logo, and the footer with the slogan and the links to `/terms` and `/privacy`. Its `layout="home"` removes the column width. At widths of 48rem or less, the header links and the Sign out button flow as one line of text that wraps between items. Thus large text does not squeeze the links into a narrow column.

`JobProgress` shows the steps as ink marks on a brush line, with a lantern at the current step. Each step names an action that comes next, so a current step is not done. The payment step of a completed job is done only if both persons confirmed. The job list and the job page use it. A cancelled job has no steps. A job with no pay has no payment step (`unpaid`).

`ConfirmButton` is a disclosure that needs no script. It shows a destructive submit button. Put it inside the form that it submits.

A user can click any part of a `ProblemCard`, so put no other interactive content in it. `AppShell` renders `<main>`, so the pages inside it must not. Design tokens and all styles are in `app/globals.css`. There is only a light theme, with WCAG AA contrast. There are no animations.

The images are in `public/brand/`. The font is `app/fonts/newsreader.woff2`, which `app/layout.tsx` loads with `next/font/local`. It has the weights 300 to 700 and a fixed optical size of 24, to keep the file small. Its license is `public/brand/newsreader-license.txt`.

`use-form-action.ts` sends a form to a server action, and React does not clear the typed values. Each form gives it the failed state to show when the request does not reach the server or gets no usable answer. `form-data.ts` reads form fields.

A failed send must not lose typed text:

- An action with typed fields returns them in `typed`, and the form uses them as default values. Thus a post without JavaScript keeps them. Never return a password. Keep typed text only in this action state, never in storage or a cookie.
- Before it saves, an action of a signed-in form calls `isSignedOut` and returns `unauthenticated`. The form offers sign in in a new tab.
- A post without JavaScript has no `next-action` header. `isSignedOut` and `redirectScriptlessPost` then redirect in the action (303). Never return a failed state for an ended session to such a post: the page redirect answers 307, which posts to `/sign-in` and shows "Server Action unavailable".
- A failed request can have saved. Its message says to check before a second send. An action that the server does not know (a new deployment) goes to the error screen.
- A form with a select that has a returned value gives it a `key` from `posted`. React resets a form that was sent before hydration, and does not change the default of a mounted select.
- For a server action request, `proxy.ts` and `isSignedOut` do not delete the cookies of an ended session, because a cookie change renders the page again and the redirect loses the text. A client component sends ids to a server action in hidden fields. It must not use `.bind`: React 19 then never answers a form post that ran without JavaScript, and the server keeps one core busy (vercel/next.js issue 57867). `app/error.tsx` uses `error-screen.tsx`.
## Focus after an action

A keyboard or screen reader user must not lose their place. `FocusKeeper` (`app/layout.tsx`) does this for all forms:

- If the server refused a field, focus moves to the first field with `aria-invalid`.
- If the sent form is gone, focus moves to the closest element around it with `data-focus-target`. If there is none, it moves to the first element on the page with `data-focus-target="result"`, then to the `h1`.

`Card` with `focusTarget` is such an element. A screen reader reads its title and text, which tell the new state. Each form that can go away needs one of these values:

- `"result"`: the card shows a new state, also on a page that the action opens.
- `"around"`: the card stays around its form. A visit to its page must not move focus to it.

A spec in `tests/e2e` calls `expectFocus` for each of these cards. A pending `Button` uses `aria-disabled`, not `disabled`, so it keeps focus.

## Forms and data

`use-form-action.ts` sends a form to a server action, and React does not clear the typed values. `form-data.ts` reads form fields. A client component sends ids to a server action in hidden fields. It must not use `.bind`: React 19 then never answers a form post that ran without JavaScript, and the server keeps one core busy (vercel/next.js issue 57867). `app/error.tsx` uses `error-screen.tsx`.
`use-form-action.ts` sends a form to a server action, and React does not clear the typed values. `form-data.ts` reads form fields. A client component sends ids to a server action in hidden fields. It must not use `.bind`: React 19 then never answers a form post that ran without JavaScript, and the server keeps one core busy (vercel/next.js issue 57867). A form must work before the page hydrates and without JavaScript. Thus a field that depends on another field is always in the server HTML, and a `when-` class in `app/globals.css` hides it with `:has()`. Do not render it from client state. `app/error.tsx` uses `error-screen.tsx`.

## Rate limits

The database applies these limits to each account, for each period of 24 hours before now. Thus direct REST calls have the same limits. A refused request has the error `PT429` (HTTP 429, `rate-limited`).

| Action | Limit |
|---|---|
| Post a problem | 30 |
| Send a job to one developer (`11-direct-jobs`) | 10, and 3 to one developer |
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

## Check an isolated preview

Keep production CAPTCHA enabled with real Turnstile keys. Run the automated journey on a dedicated HTTPS preview with a disposable Supabase project. Test keys allow anyone to pass the challenge. Keep production credentials and data out of both the preview and its database.

1. Apply the migrations to the test project and set its Auth URLs for the preview. In Supabase Auth, configure Turnstile with the test secret from the `[auth.captcha]` section of `supabase/config.toml`.
2. Configure only the preview deployment with that project's Supabase credentials and `TURNSTILE_SITE_KEY=1x00000000000000000000AA`. Verify the preview URL and the connected project before you enter any credentials.
3. Create one vendor and one developer on the preview. Confirm their emails and finish both accounts. The deployed journey starts at sign-in and cannot read the confirmation emails.
4. Set `E2E_BASE_URL` to the preview's HTTPS origin. Supply the disposable accounts through `E2E_BUSINESS_EMAIL`, `E2E_BUSINESS_PASSWORD`, `E2E_DEVELOPER_EMAIL` and `E2E_DEVELOPER_PASSWORD` in the test process.
5. Leave port 3000 free for the local server in `playwright.config.ts`. Run `npx playwright test launch --project=phone`. Record the preview URL, revision and result. Each run adds a completed job titled "Launch check" with a unique suffix that members can see.
6. Clear the test variables before running `npm run test:e2e` locally. With no `E2E_BASE_URL`, the suite creates accounts on the local stack.

For production, follow [Check that CAPTCHA is on](#check-that-captcha-is-on) and sign in manually with real Turnstile keys. Record this result separately from the preview journey.
