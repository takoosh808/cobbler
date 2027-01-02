# 01-accounts

This feature does sign up, email confirmation, account completion, sign in, sign out, password recovery and the current account. The roles are business and developer. On screen, the site is vend/r and a business is a "vendor". The database and the code keep `business`. `public.profiles` stores the role, and nobody can change it. Never trust user metadata.

Sign up takes only an email address and the age confirmation. It stores a random password. The link in the email goes to `/finish-account`. There, the person who controls the mailbox selects a password, role and display name (`completion.ts`). Auth sets the password. Then `public.complete_account` does these steps:

- It makes sure that the password is correct.
- It requires email proof from the last 15 minutes.
- It deletes all other sessions.
- It creates the profile.

The same form has an optional trade (`trade.ts`), with one list for each role (`businessTrade` and `developerTrade`). The app reads the list of the selected role. The app saves it in `public.account_trades` after the account is complete. Only the owner can read it. The public page form uses it as the first value. If the save fails, account setup still succeeds.

A signed-in account without a profile is `unfinished` and has no access to data. Row level security also requires that the session still exists (`public.has_account`). Thus a revoked session loses access immediately. The database refuses all phone numbers. It also refuses an email change until the account is complete.

Auth sends the email change messages before it saves. Thus an unfinished account can still make Auth send mail to a new address and the current address. The Auth rate limits apply. The links in those messages do not work.

For email links, `app/auth/confirm` shows a button. Only the POST behind the button uses the token. Then it redirects to the paths in `destinations.ts`. The templates are in `supabase/templates/`.

The app sets a new password only in the 15 minutes after the use of an email link (`proof.ts`). The database requires the same proof to complete an account. The Auth API does not apply that rule. Any signed-in session can set a password there. "Secure password change" only asks for a new authentication when the session is more than 24 hours old.

A password has a maximum of 72 bytes. A password change in Auth ends the other sessions. The app sends a person who loses a session this way to `/forgot-password`.

For account privacy, sign up, reset requests and new confirmation requests always give the same answer. The answer does not show if the address has an account. Each answer takes one second or more.

A database trigger limits user metadata to 2048 bytes.

The public surface is `index.ts` (server only). Logic that takes a client is in `auth.ts`. Input schemas are in `schemas.ts`.

The pages are these:

- `screens.tsx` contains home, sign up, sign in and not found.
- `finish-screen.tsx` and `confirm-screen.tsx` contain the other pages, with client forms. Server actions are in `actions.ts`.

`site-shell.tsx` shows the navigation on every page. The links depend on the role. A business gets My problems. A developer gets Problems and My applications. Both get Jobs and My profile. The logo is the link to the home page.

The home page has two actions, "I need help" and "I can help". Visitors go to sign up, and unfinished accounts go to `/finish-account`. A business gets "I need help" (`/problems/new`) and "My jobs". A developer gets "I can help" (`/problems`) and "My jobs". Thus no action leads to a page for the other role.

`member.ts` gives the account to pages for members only. It redirects visitors and unfinished accounts. `viewer.ts` tells a page if the visitor is signed in, or if accounts are unconfigured or unavailable. Sign up and sign in redirect a signed-in user to `/profile`.

Recovery pages are in `recovery-screens.tsx`, and their actions are in `email-actions.ts`. The pages are `/forgot-password`, `/reset-password` and `/link-error`. A person can request a new confirmation email from the sign up result and from `/link-error`. A confirmed but unfinished account gets a new link from `/forgot-password`.

End-to-end tests are in `tests/e2e/`. Run `npm run db:start`, then `npm run test:e2e`. Port 3000 must be free.

## Security check (CAPTCHA)

Sign up, sign in, password reset requests and new confirmation requests have a Cloudflare Turnstile check. Supabase Auth verifies the token, so direct Auth API calls also need one. The secret key of Turnstile is in Supabase only. The app has only the site key (`TURNSTILE_SITE_KEY`). Without the site key, these forms are not available.

The forms need JavaScript. The email link button and the new password form do not use the check.

`security-check.tsx` renders the widget and gets a new token after each send, because a token works only one time. An expired token or a widget error shows a message.

The form shows a message and disables the send button in these cases:

- The Turnstile script does not load, or it loads with no content.
- The script gives no answer in 10 seconds.
- The widget gives no answer in 15 seconds.

`script-loader.ts` removes a script that failed. Thus the next page with a form loads it again, and a full reload is not necessary. Do not use `next/script` for it, because it keeps a failed load. `captcha.ts` has the site key reader and the token rule. The error code is `captcha-failed`.

Auth does not do the check for a request with the secret key. Thus the app does not send the secret key with these four requests, and Auth sees the address of the app server for them. All visitors of the site share the Auth rate limits for these requests. Set the limits to agree with the number of users that you expect.

The CSP in `next.config.ts` allows `https://challenges.cloudflare.com` for scripts and frames, on every page, because a move between pages does not load a new policy.

The local stack uses the Cloudflare test keys (`supabase/config.toml`). The local Auth service and the browser must reach `challenges.cloudflare.com`. The test secret accepts only the dummy token `XXXX.DUMMY.TOKEN.XXXX`, which the test site key makes. A secret for a real widget refuses it. Anyone can send the dummy token, so a test secret gives no protection. Database tests show only that Auth refuses a request with no token. `tests/captcha.test.ts` shows how the app reads a refusal.

A widget that is narrower than 300 pixels uses the compact size.

The check does not stop a person or a paid solving service. Each account that a person finishes gets its own rate limits (`context/shared.md`).

## Limit for each visitor address

Before the app calls Auth, it calls `public.admit_auth_request` with the visitor address (`address-limit.ts`). The database counts, so all server instances share the count.

| Requests | Limit for one address |
|---|---|
| Sign in | 20 in 10 minutes |
| Sign up, password reset and new confirmation, all together | 10 in 1 hour |

An IPv6 address counts as its /64 network. A refused request is not counted. If the database does not answer, the app sends nothing to Auth.

Only the service role can run the function. The app calls it with the secret key. `08-page-images` also uses that key. The address comes only from `x-vercel-forwarded-for` on Vercel. Without that address or without the secret key, there is no limit, for example on a local stack.

`public.auth_requests` keeps the address and time of each counted request. The cron job `prune-auth-requests` deletes rows older than 1 hour.

The limit does not protect against these:

- A sender with many addresses, for example a botnet.
- Direct Auth API calls with the publishable key. Only the Auth rate limits and the CAPTCHA apply to them.
- The hourly email limit of the project. Few addresses can use it up.
- People who share one address. One of them can use up the limit for the others.

## Required hosted Auth settings

`supabase/config.toml` configures only the local stack. Set these items on the hosted project before launch:

- Turn on email sign up and "Confirm email". Turn off anonymous sign-ins and phone sign-in.
- Set the minimum password length to 8.
- Turn on "Secure password change".
- Turn off multi-factor authentication and manual identity linking.
- Set the Data API "Max rows" to 100.
- Set the Site URL to the production origin. The email links start with it.
- Set the redirect URL to the production origin followed by `/**`. Do not add a wider URL.
- Copy the files in `supabase/templates/` to the email templates "Confirm signup" and "Reset password". The default templates do not work with `/auth/confirm`.
- Set the email OTP expiry to 3600 seconds.
- Use a custom SMTP server. The built-in server has low limits and is not for production.
- After the deploy, not before it, turn on CAPTCHA protection in Authentication, Attack Protection (`context/shared.md`, step 4). Select Turnstile and enter the Turnstile secret key. Never put this secret in the app or in Vercel.
- In Authentication, Rate Limits, set the sign up, sign in and token limits for all visitors together.
- Turn on "Enable IP address forwarding". Set `SUPABASE_SECRET_KEY` (an `sb_secret_` key) in the Vercel production environment.

Without the key, production treats accounts as unconfigured. Without the setting, all visitors also share the rate limits of the verify and refresh requests.

The app reads the visitor address from `x-vercel-forwarded-for` only when it runs on Vercel. A different host forwards no address until you add the trusted header of that host. The app sends the secret key only to the verify and session refresh Auth requests. The database and storage requests with the key are the address limit and the page images (`08-page-images`). They forward no address. Thus address forwarding applies to the verify and refresh requests only.
