# 01-accounts

Sign up, email confirmation, account completion, sign in, sign out, password recovery and the current account. Roles: business, developer. The role is stored in `public.profiles` and cannot be changed. Never trust user metadata.

Sign up takes only an email address and the age confirmation, and stores a random password. The emailed link leads to `/finish-account`, where the person who controls the mailbox chooses password, role and display name (`completion.ts`): the password is set through Auth, then `public.complete_account` checks it, requires email proof from the last 15 minutes, deletes every other session and creates the profile.

A signed-in account without a profile is `unfinished` and has no access to data. Row level security also requires the session to still exist (`public.has_account`), so a revoked session loses access at once. Until then the database also refuses an email change.

Email links: `app/auth/confirm` shows a button; only the POST behind it uses the token, then redirects to the paths in `destinations.ts`. The templates are in `supabase/templates/`. A new password can only be set within 15 minutes of using an email link (`proof.ts`, repeated in the migration).

Account privacy: sign up, reset requests and confirmation resends answer the same whether or not the address is registered, and take at least one second.

User metadata is capped at 2048 bytes by a database trigger.

Public surface: `index.ts` (server only). Logic taking a client is in `auth.ts`, input schemas in `schemas.ts`.

Pages: `screens.tsx` (home, sign up, sign in, not found), `finish-screen.tsx` and `confirm-screen.tsx`, with client forms and server actions in `actions.ts`. `site-shell.tsx` renders the navigation for every page. `viewer.ts` tells pages whether the visitor is signed in, or whether accounts are unconfigured or unreachable. Signed-in users are redirected from sign up and sign in to `/profile`.

Recovery pages are in `recovery-screens.tsx` with actions in `email-actions.ts`: `/forgot-password`, `/reset-password` and `/link-error`. Confirmation can be resent from the sign up result and from `/link-error`. A confirmed but unfinished account gets a new link from `/forgot-password`.

End-to-end tests are in `tests/e2e/`. Run `npm run db:start`, then `npm run test:e2e`; it needs port 3000 free.

## Required hosted Auth settings

`supabase/config.toml` configures only the local stack. Set these on the hosted project before launch:

- Email sign up on, "Confirm email" on, anonymous sign-ins off, phone sign-in off.
- Minimum password length 8.
- "Secure password change" on.
- Multi-factor authentication and manual identity linking off.
- Data API "Max rows" 100.
- Site URL: the production origin. Email links are built from it.
- Redirect URLs: the production origin followed by `/**`, and nothing broader.
- Email templates "Confirm signup" and "Reset password": copy the files in `supabase/templates/`. The default templates do not work with `/auth/confirm`.
- Email OTP expiry 3600 seconds.
- A custom SMTP server. The built-in one is heavily limited and not meant for production.
- Rate limits: turn on "Enable IP address forwarding", and set `SUPABASE_SECRET_KEY` (an `sb_secret_` key) in the Vercel production environment. Without the key, production treats accounts as unconfigured. Without the setting, all visitors share one rate limit.

The visitor address is read from `x-vercel-forwarded-for`, only when running on Vercel. On another host nothing is forwarded until that host's trusted header is added. The secret key is sent only to the sign up, token, recover, resend and verify Auth endpoints, never with database requests.
