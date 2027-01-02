# 05-delivery

A business picks one applicant for an open problem of that business. The picked developer submits an https link and notes. The business accepts the work, or asks for changes with a note. The developer can resubmit. Payment occurs outside the site. The job is complete after the business and the developer confirm the payment.

`JobStatus` goes through these states: `picked` -> `submitted` -> (`changes-requested` -> `submitted`)* -> `accepted` -> `completed`. A job can also go to `cancelled` from `picked` or `changes-requested`. `accepted` and `completed` record who confirmed payment. `completed_jobs.payment_confirmed` is true only when both confirmed.

A developer can also accept a job that a vendor sent (`11-direct-jobs`). Such a job does not reopen after a cancellation, and only its two parties can read it. Its records do not have its title.

A pick closes the problem. Thus the problem accepts no more applications, and nobody can edit it. Each problem has at most one job that is not cancelled. The developer must be an applicant (foreign key).

## Jobs with no pay

A job with no pay has no payment step. `accept_work` completes it at once and writes it to `completed_jobs` with an empty reward. If the vendor does not review in 14 days, `settle_jobs()` completes it. It never has the state `accepted`, so `confirm_payment` refuses it. Its status has `paymentConfirmedBy: "not-applicable"`.

## Cancellations and deadlines

The business can cancel a `picked` job at any time. It can cancel a `changes-requested` job 14 days after the request if the developer did not resubmit. A cancellation keeps the job row and reopens the problem. The terms stay locked, so the business can pick any applicant, also the same one. After the deadline, the developer can resubmit until the business cancels.

When a job goes to `submitted`, `changes-requested` or `accepted`, `deadline_at` becomes the database time plus `response_window()` (14 days). One payment confirmation does not move the deadline.

`settle_jobs()` accepts overdue submissions and completes overdue accepted jobs. A submission that it accepts late gets the full payment period from that run. Thus no run takes a job from `submitted` to `completed`.

A business can pick 3 times for one problem and 30 times in total in 24 hours. This stops a loop of pick and cancel (`context/shared.md`).

The step functions do not wait for `settle_jobs()`. `request_changes`, `accept_work` and `confirm_payment` refuse a passed deadline. Thus nobody can use the time before the next run. `is_overdue` is a computed column, so pages also compare with database time.

pg_cron runs `settle_jobs()` every minute (`settle-jobs`). It also removes old run history each day. The hosted project needs the `pg_cron` extension, which the migration creates. pg_cron must run. A paused project processes the overdue jobs when it starts again. Hosted steps are in `context/shared.md`.

## Database rules

Accounts have no insert or update grant on `jobs` or `completed_jobs`. A `security definer` function makes every change: `pick_developer`, `submit_work`, `request_changes`, `accept_work`, `confirm_payment` or `cancel_job`. Each function checks the account, the actor and the current state in one update.

Submit, accept and change requests include the submission `revision` that the person saw. It is 0 before the first submission. Thus an old tab cannot overwrite a newer submission or accept it before the person sees it.

The functions refuse with these errors:

- `PT404`: the job or problem is not yours.
- `42501`: the step belongs to the other party.
- `PT409`: the state is wrong, or the problem is closed.
- `23503`: the developer is not an applicant.
- `PT429`: the pick limit is reached.

## Cancellation record

A trigger records a cancellation after submitted work (`revision > 0`) in `cancelled_jobs`. The record has only the business, problem, title and time. The same accounts that can read `completed_jobs` can read it. The business profile shows the list.

On a problem page, a developer who applied sees the number of records for that business. The developer also sees if a job on that problem is in the record. A developer who did not apply sees the same data while the problem is open.

The developer of a cancelled job also gets a notice and a link on that page. This applies at any stage.

A cancellation before the first submission records nothing, so other applicants do not learn of it. Thus every record means submitted work, a change request and 14 days with no resubmission. Every place that shows a record says this.

`pick_developer` copies `jobs.title` from the problem. `completed_jobs` and `cancelled_jobs` keep that copy. Thus a new title on a reopened problem does not change history.

The database copies the display names into `completed_jobs` when it writes the record. The completed jobs list shows the stored business name, not the current one. Thus a new display name does not change history. The job page shows the current names.

## Deleted accounts

`completed_jobs`, `cancelled_jobs` and `reports` stay when an account or a problem is deleted. The references become empty, and the rows keep copies of the names. `completed_jobs` also keeps the title and reward. Thus a developer keeps a completed job after the business is deleted, without a link to the problem.

`jobs` rows, with delivery text, are deleted with the business, the developer or the problem. Thus the other person loses the job page.

A trigger runs before a profile is deleted:

- If the business of an `accepted` job is deleted, the database writes the job to `completed_jobs` as "Delivered, payment unconfirmed". Thus the developer keeps the record.
- If the developer of a job that is not completed or cancelled is deleted, the problem opens again.

A job in another state leaves no record when the business is deleted. A problem that the owner deletes alone also leaves no record of its open job.

## Access and code

Only the business and the developer of a job can read it, with its link, notes and feedback. `completed_jobs` is the public record. Every account with a profile can read it, and it contains no delivery text. The database writes it when a job completes. The profile says "Delivered, payment unconfirmed" unless both confirmed.

The public surface is `index.ts` (server only):

- `pickDeveloper`, `submitWork`, `requestChanges`, `acceptWork`, `confirmPayment` and `cancelJob`.
- `getJob`, `getJobForProblem`, `listOwnJobs` (takes the role of the account) and `listCompletedJobs`.
- `listCancelledJobs`, `summarizeCancellations` and `deliveryLimits`.

Logic that takes a client is in `jobs.ts`, and row validation is in `rows.ts`. Lists show the newest items first and use pages in the same way as problems.

The pages are `/jobs` and `/jobs/[jobId]`, from `jobs-screen.tsx` and `job-screen.tsx`. Server actions are in `actions.ts`. `/jobs` shows the jobs of the account. The job page shows progress, submitted work and the step that the viewer can do. Anyone but the business and the developer gets the not found page.

The problem page uses `PickDeveloperForm`. `profile-screens.tsx` renders `/profile` and `/profiles/[accountId]`. A developer profile shows completed jobs. A business profile shows cancellations after submitted work. A refused step does not change the page. It asks the user to reload, so the user does not lose the message.

`tests/e2e/launch.e2e.ts` does the path from pick to the developer's profile. `tests/e2e/delivery.e2e.ts` does the cancellation journey.
