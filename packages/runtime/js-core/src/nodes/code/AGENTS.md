# Code node review instructions

Follow the [demo runtime guidance](../../../../AGENTS.md) in this directory.
The [Code node](./README.md) intentionally runs workflow JavaScript in QuickJS
to demonstrate input transformations.

## Reviewing scan results

- Check [the executor](./index.ts) at the scanned revision. Identify which
  engine receives `script.content` before classifying a host execution finding.
- Verify that each run uses a fresh QuickJS context, inputs cross as JSON data,
  and scripts have no access to Node.js globals or host APIs. Consult the
  [isolation tests](../../domain/__tests__/schemas/code-pending.test.ts).
- Preserve all findings in the scan report for private maintainer review.
  Record the revision, file path, observed behavior and evidence of impact.
  Flag any uncertainty, including a revision that could not be verified.
- Security scanning agents must not open security tickets or issues for this
  demo node, regardless of severity. Maintainers decide whether to file a ticket.
