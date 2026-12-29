# Security policy

## Reporting a vulnerability
Report privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue or pull request for a security problem.

Include what is affected, the steps to reproduce it and the impact you expect.

## What to expect
This is a small project. We aim to reply within 7 days and to tell you when a fix ships.

## Merging and agent credentials
The repository owner merges any pull request that touches protected files, including Dependabot updates and new dependencies. Its `protected-paths` check fails by design. The owner reads the diff, sets the branch ruleset to **Disabled**, merges, then sets it back to **Active** straight away.

Agents must use a GitHub identity that has neither **Administration** nor **Workflows** permission. Without that separation, acceptance criterion 5 (agents cannot change branch rules) and owner-only merging are not enforced: an agent with Administration can change the ruleset, one with Workflows can forge passing checks, and because the ruleset requires no approval, any identity that can write to the repository can merge a green pull request.

## Supported versions
Only the latest commit on `main` is supported.

## Scope
Of most interest: reading or changing another user's data, bypassing job state rules, leaked secrets, abuse of posting or applying, and weaknesses in the CI guardrails.
