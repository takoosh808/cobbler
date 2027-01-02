# 11-direct-jobs

A vendor sends a job to one developer from the public page of that developer. The page must be on. A sent job is a work ticket (`03-problems`) with one recipient, `problems.sent_to`. `is_direct` is true for it.

Only that developer can accept or refuse it. A refusal is final. The vendor can withdraw the job before an answer. Nobody can change its fields after it is sent. To change it, the vendor withdraws it and sends a new one. The send form says this on the reward, "Expected result" and "Done when".

## Who can read it

Only the vendor, the developer and the owner of the site can read a sent job. This is also true for its job. It is not in the list of open problems, on the public page of the vendor or at a public address.

Its completed job record and cancellation record show like other records, so that work and cancellations stay visible. They have the title "Job sent to one developer" and no `problem_id`. The names, date, reward and payment state are as in other records.

## Database rules

- `accept_direct_job` makes the application and the job in one step, and closes the problem as taken. The job then follows the states of `05-delivery`.
- `refuse_direct_job` closes the problem and sets `refused_at`.
- A developer cannot insert an application for a sent job, so the vendor cannot pick anyone for it.
- A sent job never opens again, also after a cancellation.
- When the account of the developer is deleted, the database deletes the jobs sent to it. Completed and cancellation records stay. An accepted job that is not complete leaves no record.

The functions refuse with `PT404` (no such job or developer page) and `PT409` (the job is closed).

## Limits

A vendor can send 10 jobs in 24 hours, and 3 of them to one developer (`PT429`). A sent job also counts in the limit of 30 posted problems. An accepted sent job does not count in the limits for applications or picks.

## Code

The public surface is `index.ts` (server only): `SendJobScreen`, `SentJobsScreen`, `SentJobSection` and `SentJobsNotice`. Logic that takes a client is in `offers.ts`.

| Path | Content |
|---|---|
| `/neighbors/[pageId]/send-job` | the ticket form, for vendors |
| `/sent-jobs` | all jobs sent to the developer, with their status |
| `/problems/[problemId]` | the sent job, with the actions of the two parties |

After the developer accepts, `/my-problems`, `/sent-jobs` and `/problems/[problemId]` show the state of the job, with the same labels as `/jobs`.
