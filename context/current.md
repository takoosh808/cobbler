# Current step: merge Stages 10 to 12, then launch readiness

Stages 1 to 12 and the fixes from the customer reviews are in the code. The hosted database has the migrations through `20270112000000_pilot_counts.sql`. Stage 5 launch evidence is pending.

Lighthouse mobile for the Stage 10 lists used the production build with a stand-in backend and 20 cards, not a hosted site. Accessibility was 100. Performance was 90 to 99 over 18 runs with the final card images. Measure the lists again on the preview.

1. [PR #25](https://github.com/takoosh808/cobbler/pull/25) and [PR #26](https://github.com/takoosh808/cobbler/pull/26) merged. At 08bd4d6, CI and both CodeQL analyses passed. GitHub reported main protected and zero open Dependabot, code scanning or secret scanning alerts.
2. Owner reviews and merges the pull request that brings Stages 11 and 12 and the fixes to main.
3. Deploy that code. Verify [Storage cleanup](08-page-images.md#hosted-steps).
4. Run the full journey on an [isolated HTTPS preview](shared.md#check-an-isolated-preview). Keep production CAPTCHA enabled.
5. Record the run and hosted Lighthouse results. Recheck protections and security alerts before launch. Resolve any high or critical alerts. Confirm owner review of the live terms and privacy pages, which Stages 9, 10 and 11 change.
6. Approve professors as in [09-professors](09-professors.md#approve-and-remove-site-owner).

The owner decides if the records of sent jobs stay visible to other accounts. Now they show without the title ([11-direct-jobs](11-direct-jobs.md)).

Stage 12 is the pilot. The site owner reads the counts as in [12-pilot](12-pilot.md#read-the-counts-site-owner). The other two criteria need the owner: invite at least 10 developers and 10 vendors to turn on a page, then decide about the next version. No stage in [VISION.md](../VISION.md) has more code to build. The preview run, hosted Lighthouse results and alert checks above still wait for a deployed preview. Keep this handoff current.
