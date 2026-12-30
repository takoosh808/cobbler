# 01-accounts

This feature does sign up, email confirmation, account completion, sign in, sign out, password recovery and the current account. The roles are business and developer. `public.profiles` stores the role, and nobody can change it. Never trust user metadata.

Sign up takes only an email address and the age confirmation. It stores a random password. The link in the email goes to `/finish-account`. There, the person who controls the mailbox selects a password, role and display name (`completion.ts`). Auth sets the password. Then `public.complete_account` does these steps:

- It makes sure that the password is correct.
- It requires email proof from the last 15 minutes.
- It deletes all other sessions.
- It creates the profile.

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

`site-shell.tsx` shows the navigation on every page. The links depend on the role. A business gets My problems. A developer gets Problems and My applications. Both get Jobs.

`member.ts` gives the account to pages for members only. It redirects visitors and unfinished accounts. `viewer.ts` tells a page if the visitor is signed in, or if accounts are unconfigured or unavailable. Sign up and sign in redirect a signed-in user to `/profile`.

Recovery pages are in `recovery-screens.tsx`, and their actions are in `email-actions.ts`. The pages are `/forgot-password`, `/reset-password` and `/link-error`. A person can request a new confirmation email from the sign up result and from `/link-error`. A confirmed but unfinished account gets a new link from `/forgot-password`.

End-to-end tests are in `tests/e2e/`. Run `npm run db:start`, then `npm run test:e2e`. Port 3000 must be free.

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
- For rate limits, turn on "Enable IP address forwarding". Set `SUPABASE_SECRET_KEY` (an `sb_secret_` key) in the Vercel production environment.

Without the key, production treats accounts as unconfigured. Without the setting, all visitors share one rate limit.

The app reads the visitor address from `x-vercel-forwarded-for` only when it runs on Vercel. A different host forwards no address until you add the trusted header of that host. The app sends the secret key only to the sign up, token, recover, resend and verify Auth endpoints. It never sends the key with database requests.
