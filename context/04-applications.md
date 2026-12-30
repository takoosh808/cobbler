# 04-applications

A developer applies to an open problem once, with a message. An application cannot be edited or withdrawn. It is visible only to the applicant and the posting business.

The database allows inserts only to developers, for themselves; a trigger locks the problem row and refuses a closed one, so closing and applying cannot cross.

Public surface: `index.ts` (server only): `applyToProblem`, `getOwnApplication`, `listOwnApplications`, `listApplicants` (posting business only, otherwise `not-found`) and `applicationLimits`. Logic taking a client is in `applications.ts`. Lists are newest first and paged like problems.

Pages: `/problems/[problemId]` and `/applications`, built in `screens.tsx`. The problem page shows the owner the close control and the applicants, and shows a developer the apply form or their own application.
