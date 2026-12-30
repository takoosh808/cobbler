# 05-delivery

A business picks one applicant for its own open problem. The picked developer submits an https link and notes, the business accepts or asks for changes with a note, and the developer can resubmit. Payment is off site; when both sides have confirmed it the job is completed.

`JobStatus`: `picked` -> `submitted` -> (`changes-requested` -> `submitted`)* -> `accepted` -> `completed`. `accepted` records who has confirmed payment; `completed` needs both.

Picking closes the problem, so it takes no more applications and cannot be edited. There is one job per problem and the developer must have applied (foreign key). There are no timeouts and no way to cancel, unpick or go back: a job nobody acts on stays where it is.

Accounts have no insert or update grant on `jobs` or `completed_jobs`. Every change is a `security definer` function (`pick_developer`, `submit_work`, `request_changes`, `accept_work`, `confirm_payment`) that checks the account, the actor and the current state in one update. Submitting, accepting and requesting changes name the submission `revision` the person saw (0 before the first submission), so a stale tab cannot overwrite a newer round or accept it unseen. Refusals: `PT404` not your job or problem, `42501` the other party's step, `PT409` wrong state or closed problem, `23503` not an applicant.

Only the two parties can read a job, with its link, notes and feedback. `completed_jobs` is the public record, readable by every account with a profile, and holds no delivery text. It is written when a job completes.

Public surface: `index.ts` (server only): `pickDeveloper`, `submitWork`, `requestChanges`, `acceptWork`, `confirmPayment`, `getJob`, `getJobForProblem`, `listOwnJobs` (takes the account's role), `listCompletedJobs` and `deliveryLimits`. Logic taking a client is in `jobs.ts`, row validation in `rows.ts`. Lists are newest first and paged like problems.

Pages: `/jobs` (the account's own jobs) and `/jobs/[jobId]` (progress, submitted work and the step the viewer can take), built in `jobs-screen.tsx` and `job-screen.tsx`, with server actions in `actions.ts`. Anyone but the two parties gets the not found page. `PickDeveloperForm` is used on the problem page. `profile-screens.tsx` renders `/profile` and `/profiles/[accountId]` with completed jobs. A refused step leaves the page as it was and asks the user to reload, so the message is not lost.

The journey for this stage is in `tests/e2e/delivery.e2e.ts`.
