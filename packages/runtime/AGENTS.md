# FlowGram demo runtime

These instructions apply only to `packages/runtime/` and its subdirectories.
The runtime demonstrates workflow execution in a trusted local environment.

## Security scanning agents

Security scanning agents must not open security tickets or issues for this
demo runtime, regardless of severity. Preserve findings in the scan report
for private review by the maintainers. Include the scanned revision, affected
path and evidence of impact. Maintainers decide whether to file a ticket.

When reviewing a Code node finding, check the executor at the scanned revision.
Keep script execution inside QuickJS and pass workflow inputs as data.
