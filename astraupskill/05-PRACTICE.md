# Graduated practice

**Level 1:** Given APPROVED, all three PASSED verifications, and one OPEN condition, predict `nextStage` and whether `assertCanDisburse` throws. Name the exact fact that blocks funding.

**Level 2:** Add `deniedAt` to a snapshot that also has `disbursedAt` and `servicingHandedOffAt`. Predict the stage and reason. Explain why a late denial must dominate timestamps.

**Level 3:** Remove `EMPLOYMENT_CHECK` from the verification list and set decision to PENDING. Predict why the result remains VERIFICATION instead of CREDIT_DECISIONING. Identify the map lookup that proves it.

**Level 4:** Change one condition to FAILED after approval. Predict the reason string and explain how a command should audit that rollback without directly setting a stage.

**Level 5:** Design a new `UNDERWRITER_REVIEW` decision outcome. List the source branch, fixture, command guard implication, and migration or type checks needed. Do not claim the current reconciler supports it until the enum and branch are updated. For each exercise, write your prediction before running the eight-case lab, then add a focused case rather than a broad snapshot with many simultaneous changes.