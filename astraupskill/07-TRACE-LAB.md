# Trace lab

Use this table to trace branch order before running the lab.

| Facts observed | First matching branch | Stage | Operational meaning |
|---|---|---|---|
| declined decision and denial date | denial | DENIED | stop lifecycle work |
| servicing timestamp | servicing handoff | SERVICING_HANDOFF | package transferred |
| disbursed timestamp only | disbursed | DISBURSEMENT | funded, awaiting transfer |
| missing required check | verification completeness | VERIFICATION | wait for provider result |
| failed condition after approval | failed condition | CONDITIONS | resolve or retry condition |
| all checks passed and no open condition | approval | APPROVED | eligible for disbursement |

The table is a prediction tool, not a substitute for source reading. In the first row, later timestamps cannot override denial because the function checks denial first. In the last row, `assertCanDisburse` accepts the evaluation only after the reconciler returns APPROVED. The [runtime lab](../tests/runtime-workflow-reconciliation-lab.test.mjs) covers every row except that the first row combines denial with stale funded timestamps to make precedence visible. Add a trace assertion if you change branch order. Then consider the command path: it must load current aggregate facts and persist the computed stage inside a transaction. Pure trace success does not establish that database read and write boundaries are correct.