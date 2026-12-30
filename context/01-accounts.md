# 01-accounts

Sign up, email confirmation, sign in, sign out, password recovery and the current account. Roles: business, developer. The role is stored in `public.profiles` and cannot be changed. Never trust user metadata after signup.

Age: a database trigger on `auth.users` rejects any new user whose metadata does not hold `confirmed_adult: true`, then creates the profile. This covers direct Auth API and admin calls.

Email links: `app/auth/confirm` verifies the token and redirects to the paths in `destinations.ts`. The templates are in `supabase/templates/`. A new password can only be set within 15 minutes of opening an email link.

Account privacy: sign up, reset requests and confirmation resends answer the same whether or not the address is registered. Reset and resend also take at least one second.

Public surface: `index.ts` (server only). Logic taking a client is in `auth.ts`, input schemas in `schemas.ts`.

Pages: `screens.tsx` (home, sign up, sign in, not found) with client forms and server actions in `actions.ts`. `site-shell.tsx` renders the navigation for every page. `viewer.ts` tells pages whether the visitor is signed in, or whether accounts are unconfigured or unreachable. Signed-in users are redirected from sign up and sign in to `/profile`.

Recovery pages are in `recovery-screens.tsx` with actions in `email-actions.ts`: `/forgot-password`, `/reset-password` and `/link-error`. Confirmation can be resent from the sign up result, from sign in and from `/link-error`.

End-to-end tests are in `tests/e2e/`. Run `npm run db:start`, then `npm run test:e2e`; it needs port 3000 free.

## Required hosted Auth settings

`supabase/config.toml` configures only the local stack. Set these on the hosted project before launch:

- Email sign up on, "Confirm email" on, anonymous sign-ins off, phone sign-in off.
- Minimum password length 8.
- Site URL: the production origin. Email links are built from it.
- Redirect URLs: the production origin followed by `/**`, and nothing broader.
- Email templates "Confirm signup" and "Reset password": copy the files in `supabase/templates/`. The default templates do not work with `/auth/confirm`.
- Email OTP expiry 3600 seconds.
- A custom SMTP server. The built-in one is heavily limited and not meant for production.
- Rate limits: turn on "Enable IP address forwarding", and set `SUPABASE_SECRET_KEY` (an `sb_secret_` key) in the Vercel production environment. Without the key, production treats accounts as unconfigured. Without the setting, all visitors share one rate limit.

The visitor address is read from `x-vercel-forwarded-for`, only when running on Vercel. On another host nothing is forwarded until that host's trusted header is added. The secret key is sent only to the sign up, token, recover, resend and verify Auth endpoints, never with database requests.
