# Verification and limits

Executed from the staged `ww10` project:

```text
node --experimental-vm-modules --test tests/runtime-workflow-reconciliation-lab.test.mjs
```

The run passed eight cases: denial precedence over stale funded timestamps, servicing handoff precedence, missing verification, failed-condition rollback, open-condition disbursement refusal, and complete approval plus pending-decision routing. The test imports the actual production reconciler and guard. Results are recorded in [evidence/results.json](evidence/results.json) with the TAP log at [evidence/crud-b05-astra-runtime.log](evidence/crud-b05-astra-runtime.log).

No production source was changed because the reviewed path already recomputes stage from aggregate facts and guards disbursement. The lab does not run Vitest, Next route handlers, Prisma, a real transaction, or provider callbacks. It cannot establish that command snapshot construction includes every row, that authorization is correct, or that concurrent events are isolated. Those limits are material. The original application test remains in `tests/workflow-transition.test.ts`; this lab supplements it with runtime coverage and explicit traces. Before deployment, run the project's normal typecheck and provider-backed command tests. Treat this evidence as accepted pure-domain cases, not as a claim that the full application stack has been verified.
The accepted expanded suite adds funded-only, incomplete-intake, failed-verification and referred-decision scenarios in two named cases. The pending case starts from VERIFICATION and expects CREDIT_DECISIONING, demonstrating explicit routing rather than preservation of the current stage. No test claims to execute the final fallback branch. A condition sending a workflow back to CONDITIONS is a domain stage change, not evidence of database rollback.

## Astra execution evidence

The captured focused production-source suite executed 8 tests: all passed, zero failed and zero skipped. Read the [captured output](evidence/crud-b05-astra-runtime.log) and [exact command and limits](evidence/results.json). Earlier check records remain preserved in the workspace.
