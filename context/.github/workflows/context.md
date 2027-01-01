# Continuous integration and security checks

Start with [ci.yml](../../../.github/workflows/ci.yml). Trace the failed job to its command. Separate guardrails.yml, codeql.yml and dependency-review.yml handle policy and security checks.

## Check

Reproduce the failing command with the workflow's Node version.

[Task index](../../context.md)
