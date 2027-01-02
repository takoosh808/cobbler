# Current step: merge Stages 10 to 12, then launch readiness

Main includes features through Stage 9. [PR #28](https://github.com/takoosh808/cobbler/pull/28) adds Stage 10, the directories of vendors and developers, and waits for the owner. [PR #29](https://github.com/takoosh808/cobbler/pull/29) adds Stage 11, send a job to one developer, on top of #28. [PR #30](https://github.com/takoosh808/cobbler/pull/30) adds the pilot counts of Stage 12, on top of #29. Stage 5 launch evidence is pending.

Lighthouse mobile for the Stage 10 lists used the production build with a stand-in backend and 20 cards, not a hosted site. Accessibility was 100. Performance was 90 to 99 over 18 runs with the final card images. Measure the lists again on the preview.

1. [PR #25](https://github.com/takoosh808/cobbler/pull/25) and [PR #26](https://github.com/takoosh808/cobbler/pull/26) merged. At 08bd4d6, CI and both CodeQL analyses passed. GitHub reported main protected and zero open Dependabot, code scanning or secret scanning alerts.
2. Owner reviews and merges #28, then #29, then #30. Stage 9 ([PR #27](https://github.com/takoosh808/cobbler/pull/27)) is merged.
3. Apply the image migrations, `20270109000000_work_tickets.sql`, `20270110000000_directories.sql`, `20270111000000_direct_jobs.sql` and `20270112000000_pilot_counts.sql` to the hosted database. Deploy the code at the same time, because the old code cannot post a problem after the ticket migration and cannot add a developer photo after the directory migration, and the new code cannot show images without it. The new code also cannot read problems without the direct jobs migration. Verify [Storage cleanup](08-page-images.md#hosted-steps).
4. Run the full journey on an [isolated HTTPS preview](shared.md#check-an-isolated-preview). Keep production CAPTCHA enabled.
5. Record the run and hosted Lighthouse results. Recheck protections and security alerts before launch. Resolve any high or critical alerts. Confirm owner review of the live terms and privacy pages, which Stages 9, 10 and 11 change.
6. Approve professors as in [09-professors](09-professors.md#approve-and-remove-site-owner).

The owner decides if the records of sent jobs stay visible to other accounts. Now they show without the title ([11-direct-jobs](11-direct-jobs.md)).

Stage 12 is the pilot. The site owner reads the counts as in [12-pilot](12-pilot.md#read-the-counts-site-owner). The other two criteria need the owner: invite at least 10 developers and 10 vendors to turn on a page, then decide about the next version. No stage in [VISION.md](../VISION.md) has more code to build. The preview run, hosted Lighthouse results and alert checks above still wait for a deployed preview. Keep this handoff current.
