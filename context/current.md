# Current step: merge Stage 9, then launch readiness

Main includes features through Stage 8. [PR #27](https://github.com/takoosh808/cobbler/pull/27) adds Stage 9, work tickets and professors, and waits for the owner. Stage 5 launch evidence is pending. [PR #25](https://github.com/takoosh808/cobbler/pull/25) passed 307 local tests. Mobile Lighthouse scored 99–100 for performance and 100 for accessibility.

1. [PR #25](https://github.com/takoosh808/cobbler/pull/25) and [PR #26](https://github.com/takoosh808/cobbler/pull/26) merged. At 08bd4d6, CI and both CodeQL analyses passed. GitHub reported main protected and zero open Dependabot, code scanning or secret scanning alerts.
2. Owner reviews and merges #27.
3. Apply the image migrations and `20270109000000_work_tickets.sql` to the hosted database. Deploy the code at the same time, because the old code cannot post a problem after the ticket migration. Verify [Storage cleanup](08-page-images.md#hosted-steps).
4. Run the full journey on an [isolated HTTPS preview](shared.md#check-an-isolated-preview). Keep production CAPTCHA enabled.
5. Record the run and hosted Lighthouse results. Recheck protections and security alerts before launch. Resolve any high or critical alerts. Confirm owner review of the live terms and privacy pages, which Stage 9 changes.
6. Approve professors as in [09-professors](09-professors.md#approve-and-remove-site-owner).

Next feature: [Stage 10](../VISION.md#stage-10-directories-with-profile-cards), directories with profile cards. Keep this handoff current.
