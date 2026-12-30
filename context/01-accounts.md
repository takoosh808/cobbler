# 01-accounts

Sign up, sign in, sign out and the current account. Roles: business, developer. The role is stored in `public.profiles` and cannot be changed. Never trust user metadata after signup.

Age: a database trigger on `auth.users` rejects any new user whose metadata does not hold `confirmed_adult: true`, then creates the profile. This covers direct Auth API and admin calls.

Public surface: `index.ts` (server only). Logic taking a client is in `auth.ts`, input schemas in `schemas.ts`.

Pages: `screens.tsx` (home, sign up, sign in, not found) with client forms and server actions in `actions.ts`. `site-shell.tsx` renders the navigation for every page. `viewer.ts` tells pages whether the visitor is signed in, or whether accounts are unconfigured or unreachable. Signed-in users are redirected from sign up and sign in to `/profile`.
