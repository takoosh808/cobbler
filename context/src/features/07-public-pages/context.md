# Publish or hide a neighbor page

Read the [feature guide](../../../07-public-pages.md) and trace [the route](../../../../app/profile/public-page/page.tsx) through [index.ts](../../../../src/features/07-public-pages/index.ts) to [edit-screen.tsx](../../../../src/features/07-public-pages/edit-screen.tsx). For public reads, see [reading.ts](../../../../src/features/07-public-pages/reading.ts).

Compare owner and anonymous views after visibility changes. Check image access separately when hiding a page.

## Check

Run `npm run test:db` for [public-page-rules.test.ts](../../../../tests/db/public-page-rules.test.ts).

[Task index](../../../context.md)
