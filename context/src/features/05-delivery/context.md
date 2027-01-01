# Pick a developer, review work or confirm payment

Read the [feature guide](../../../05-delivery.md) and trace [the route](../../../../app/jobs/%5BjobId%5D/page.tsx) through [index.ts](../../../../src/features/05-delivery/index.ts) to [job-screen.tsx](../../../../src/features/05-delivery/job-screen.tsx). For job data, see [jobs.ts](../../../../src/features/05-delivery/jobs.ts).

Follow job state into the next available action and the work history shown on profiles. Check cancellation and deadlines separately.

## Check

Run `npm run test:db` for [delivery-rules.test.ts](../../../../tests/db/delivery-rules.test.ts).

[Task index](../../../context.md)
