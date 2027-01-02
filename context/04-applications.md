# 04-applications

A developer applies to an open problem only one time, with a message. Nobody can edit or withdraw an application. A job that was sent to one developer takes no applications (`11-direct-jobs`). Only the applicant and the business that posted the problem can see it.

The database lets only developers insert an application, and only for themselves. A trigger runs after the access check. It locks the problem row and refuses a closed problem (error `PT409`, HTTP 409). Thus a close and an application cannot cross.

A developer sees all ticket fields on the problem page before applying.

An application contains the `terms_version` of the problem that the developer saw. The same trigger refuses a different version (`PT412`, `terms-changed`). The page then loads the terms again and keeps the message.

Planner statistics are off for the application columns. Thus `count=planned` cannot show the number of applications for a problem. It still shows the approximate total number of applications.

A developer can send 30 applications in 24 hours (`context/shared.md`).

The public surface is `index.ts` (server only):

- `applyToProblem`, `getOwnApplication` and `applicationLimits`.
- `listOwnApplications`. If the business picked you, it includes your newest job and tells if that job was cancelled or completed. `/applications` shows a completed sent job as "Job completed" (`outcome.ts`).
- `listApplicants`. Only the business that posted the problem can use it. Others get `not-found`.

Logic that takes a client is in `applications.ts`. Lists show the newest items first and use pages in the same way as problems.

The pages are `/problems/[problemId]`, `/problems/[problemId]/edit` and `/applications`, from `screens.tsx`. The edit page uses the `03-problems` form and tells it if a developer applied.

The problem page shows the owner the close control and the applicants. A closed problem that nobody took shows a "Problem closed" card. While the problem is open, each applicant has a pick button from `05-delivery`. The page shows a developer the apply form or the developer's application. On a taken problem, the business and the picked developer also get a link to the job.
