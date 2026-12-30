# 04-applications

A developer applies to an open problem once, with a message. An application cannot be edited or withdrawn. It is visible only to the applicant and the posting business.

The database allows inserts only to developers, for themselves; a trigger, run after the access check, locks the problem row and refuses a closed one (error `PT409`, HTTP 409), so closing and applying cannot cross. An application carries the problem's `terms_version` the developer saw; the same trigger refuses another one (`PT412`, `terms-changed`), and the page reloads the terms while keeping the message.

Planner statistics are off for the application columns, so `count=planned` cannot reveal how many applications a problem has. It still shows roughly how many applications exist in total.

Public surface: `index.ts` (server only): `applyToProblem`, `getOwnApplication`, `listOwnApplications` (with your newest job, and whether it was cancelled, when you were picked), `listApplicants` (posting business only, otherwise `not-found`) and `applicationLimits`. Logic taking a client is in `applications.ts`. Lists are newest first and paged like problems.

Pages: `/problems/[problemId]`, `/problems/[problemId]/edit` (the `03-problems` form, told whether anyone applied) and `/applications`, built in `screens.tsx`. The problem page shows the owner the close control and the applicants, each with a pick button from `05-delivery` while the problem is open, and shows a developer the apply form or their own application. On a taken problem the two parties also get a link to the job.
