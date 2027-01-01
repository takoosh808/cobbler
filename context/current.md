# Current step: merge Stage 9, then launch readiness

Main includes features through Stage 8. [PR #27](https://github.com/takoosh808/cobbler/pull/27) adds Stage 9, work tickets and professors, and waits for the owner. Stage 5 launch evidence is pending.

1. Owner reviews and merges #27.
2. Apply the image migrations and `20270109000000_work_tickets.sql` to the hosted database. Deploy the code at the same time, because the old code cannot post a problem after the ticket migration. Verify [Storage cleanup](08-page-images.md#hosted-steps).
3. Run the full journey on an [isolated HTTPS preview](shared.md#check-an-isolated-preview). Keep production CAPTCHA enabled.
4. Record the run, hosted Lighthouse results, GitHub protections and security alerts. Resolve any high or critical alerts. Confirm owner review of the live terms and privacy pages, which Stage 9 changes.
5. Approve professors as in [09-professors](09-professors.md#approve-and-remove-site-owner).

Next feature: [Stage 10](../VISION.md#stage-10-directories-with-profile-cards), directories with profile cards. Keep this handoff current.
