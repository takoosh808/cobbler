# 05-delivery

A business picks one applicant for its own open problem. The picked developer submits an https link and notes, the business accepts or asks for changes with a note, and the developer can resubmit. Payment is off site; when both sides have confirmed it the job is completed.

`JobStatus`: `picked` -> `submitted` -> (`changes-requested` -> `submitted`)* -> `accepted` -> `completed`, or `cancelled` from `picked` or `changes-requested`. `accepted` and `completed` record who has confirmed payment; `completed_jobs.payment_confirmed` is true only when both did.

Picking closes the problem, so it takes no more applications and cannot be edited. There is one job per problem that is not cancelled, and the developer must have applied (foreign key).

## Cancelling and deadlines

The business can cancel a `picked` job at any time, and a `changes-requested` job 14 days after the request if nothing was resubmitted. Cancelling keeps the job row and reopens the problem (terms stay locked), so any applicant can be picked, the same one included. The developer can resubmit after the deadline until the business cancels.

Entering `submitted`, `changes-requested` or `accepted` sets `deadline_at` to the database time plus `response_window()` (14 days); one payment confirmation does not move it. `settle_jobs()` accepts overdue submissions and completes overdue accepted jobs. A submission accepted late gets the full payment window from that run, so no run takes a job from `submitted` to `completed`. The step functions do not wait for it: `request_changes`, `accept_work` and `confirm_payment` refuse a passed deadline, so the gap before the next run cannot be used. `is_overdue` is a computed column, so pages compare with database time too.

pg_cron runs `settle_jobs()` every minute (`settle-jobs`) and trims its run history daily. The hosted project needs the `pg_cron` extension, which the migration creates, and must be running: a paused project settles when it resumes. Hosted steps are in `context/shared.md`.

Accounts have no insert or update grant on `jobs` or `completed_jobs`. Every change is a `security definer` function (`pick_developer`, `submit_work`, `request_changes`, `accept_work`, `confirm_payment`, `cancel_job`) that checks the account, the actor and the current state in one update. Submitting, accepting and requesting changes name the submission `revision` the person saw (0 before the first submission), so a stale tab cannot overwrite a newer round or accept it unseen. Refusals: `PT404` not your job or problem, `42501` the other party's step, `PT409` wrong state or closed problem, `23503` not an applicant.

A cancellation after work was submitted (`revision > 0`) is recorded by a trigger in `cancelled_jobs`: business, problem, title and time only, readable like `completed_jobs`. It is listed on the business profile. On a problem page, a developer who has applied sees the business's count and whether a job on that problem is in the record; one who has not applied sees the same while the problem is open. The developer whose job was cancelled, at any stage, is told so there with a link to it. Cancelling before any submission records nothing, so other applicants are not told about it. Every record therefore follows submitted work, requested changes and 14 days with no resubmission, and every place that shows it says so.

`jobs.title` is copied from the problem at pick time, and `completed_jobs` and `cancelled_jobs` keep that copy, so renaming a reopened problem does not change history.

Only the two parties can read a job, with its link, notes and feedback. `completed_jobs` is the public record, readable by every account with a profile, and holds no delivery text. It is written when a job completes, and the profile says "Delivered, payment unconfirmed" unless both confirmed.

Public surface: `index.ts` (server only): `pickDeveloper`, `submitWork`, `requestChanges`, `acceptWork`, `confirmPayment`, `cancelJob`, `getJob`, `getJobForProblem`, `listOwnJobs` (takes the account's role), `listCompletedJobs`, `listCancelledJobs`, `summarizeCancellations` and `deliveryLimits`. Logic taking a client is in `jobs.ts`, row validation in `rows.ts`. Lists are newest first and paged like problems.

Pages: `/jobs` (the account's own jobs) and `/jobs/[jobId]` (progress, submitted work and the step the viewer can take), built in `jobs-screen.tsx` and `job-screen.tsx`, with server actions in `actions.ts`. Anyone but the two parties gets the not found page. `PickDeveloperForm` is used on the problem page. `profile-screens.tsx` renders `/profile` and `/profiles/[accountId]` with completed jobs for developers and cancellations after submitted work for businesses. A refused step leaves the page as it was and asks the user to reload, so the message is not lost.

The journey for this stage is in `tests/e2e/delivery.e2e.ts`.
