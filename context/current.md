# Current step: verify launch readiness

Main includes features through Stage 8. Stage 5 launch evidence is pending. [PR #25](https://github.com/takoosh808/cobbler/pull/25) passed 307 local tests. Mobile Lighthouse scored 99–100 for performance and 100 for accessibility.

1. [PR #25](https://github.com/takoosh808/cobbler/pull/25) and [PR #26](https://github.com/takoosh808/cobbler/pull/26) merged. At 08bd4d6, CI and both CodeQL analyses passed. GitHub reported main protected and zero open Dependabot, code scanning or secret scanning alerts.
2. Apply both image migrations before deploying. Verify [Storage cleanup](08-page-images.md#hosted-steps).
3. Run the full journey on an [isolated HTTPS preview](https://github.com/takoosh808/cobbler/blob/712c552caba1f6c74a16508e4f4369602832fe89/context/shared.md#check-an-isolated-preview). Keep production CAPTCHA enabled.
4. Record the run and hosted Lighthouse results. Recheck protections and security alerts before launch. Resolve any high or critical alerts. Confirm owner review of the live terms and privacy pages.

Next feature: [Stage 9](../VISION.md#stage-9-work-tickets-and-professors), work tickets and professors. Keep this handoff current.
