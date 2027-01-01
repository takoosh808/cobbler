# Current step: verify launch readiness

Main includes features through Stage 8. Stage 5 launch evidence is pending. [PR #25](https://github.com/takoosh808/cobbler/pull/25) passed 307 local tests. Mobile Lighthouse scored 99–100 for performance and 100 for accessibility.

1. Owner reviews CI and protected package changes, then merges #25.
2. Apply both image migrations before deploying. Verify [Storage cleanup](08-page-images.md#hosted-steps).
3. Run the full journey on an [isolated HTTPS preview](https://github.com/takoosh808/cobbler/blob/712c552caba1f6c74a16508e4f4369602832fe89/context/shared.md#check-an-isolated-preview). Keep production CAPTCHA enabled.
4. Record the run, hosted Lighthouse results, GitHub protections and security alerts. Resolve any high or critical alerts. Confirm owner review of the live terms and privacy pages.

In progress: [Stage 9](../VISION.md#stage-9-work-tickets-and-professors), work tickets and professors, on branch `claude/work-tickets`. Items 1 to 4 above wait for the owner. Keep this handoff current.
