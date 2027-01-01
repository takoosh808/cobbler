# Report content or read policies

Read the [feature guide](../../../06-moderation.md) and trace [the route](../../../../app/terms/page.tsx) through [index.ts](../../../../src/features/06-moderation/index.ts) to [terms-screen.tsx](../../../../src/features/06-moderation/terms-screen.tsx). For report handling, see [reports.ts](../../../../src/features/06-moderation/reports.ts).

For reports, trace the form through the action and inspect who can read the result. For legal copy, use the terms and privacy screens.

## Check

Run `npm run test:db` for [reports.test.ts](../../../../tests/db/reports.test.ts).

[Task index](../../../context.md)
