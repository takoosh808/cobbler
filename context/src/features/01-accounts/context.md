# Sign up, sign in, verify email or recover access

Read the [feature guide](../../../01-accounts.md) and trace [the route](../../../../app/auth/confirm/page.tsx) through [index.ts](../../../../src/features/01-accounts/index.ts) to [confirm-screen.tsx](../../../../src/features/01-accounts/confirm-screen.tsx). For recent email proof, see [proof.ts](../../../../src/features/01-accounts/proof.ts).

Check token handling on confirmation and recent proof on account completion or password reset. Session refresh also crosses the root proxy.

## Check

Run `npm run test:db` for [accounts.test.ts](../../../../tests/db/accounts.test.ts).

[Task index](../../../context.md)
