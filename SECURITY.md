# Security policy

## Reporting a vulnerability
Report privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue or pull request for a security problem.

Include what is affected, the steps to reproduce it and the impact you expect.

## What to expect
This is a small project. We aim to reply within 7 days and to tell you when a fix ships.

## Merging
The repository owner merges any pull request that touches protected files, including Dependabot updates and new dependencies. Its `protected-paths` check fails by design, so the owner reads the diff before merging.

## Supported versions
Only the latest commit on `main` is supported.

## Scope
Of most interest: reading or changing another user's data, bypassing job state rules, leaked secrets, abuse of posting or applying, and weaknesses in the CI guardrails.
