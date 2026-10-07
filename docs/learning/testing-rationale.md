# Testing Rationale

Vitest runs only `tests/**/*.test.ts` (`vitest.config.ts:8`) in a Node environment, with `@` aliased to `src` (`:10-13`). There are four files with one test each. A fifth file, a `node:test` lab, is covered in section 5. None needs a database or mocks a module: each one calls a pure function or the route wrapper with an injected session. This document does not report pass or fail status. Run `npm test` yourself.

## 1. `tests/auth-permissions.test.ts`: "borrower cannot call an underwriter-protected endpoint"

**How it works:** It builds a handler with `createRouteHandler({ permission: "application:record-decision", resolveSession: async () => ({ user: { role: "BORROWER", ... } }), handler })` (`:9-22`). It calls the handler with a bare `Request` (`:24-26`) and asserts status 403 and that the error message contains `"BORROWER"` (`:28-31`).

**What it proves:** The wrapper consults the real `rolePermissions` matrix (nothing is mocked). `BORROWER` lacks `application:record-decision`, and the rejection happens before the handler body runs (the handler would have returned `{ ok: true }`).

**What it does not prove:**
- That the real decision route declares that permission. The test builds its own handler, so deleting `permission:` from `src/app/api/applications/[applicationId]/decision/route.ts:14` would not fail it.
- Positive paths (an underwriter *can* call it).
- Cookie parsing and HMAC verification. `resolveSession` bypasses `getSessionFromRequest` entirely.

**Better coverage:**
- A table test that imports each route module and asserts its declared permission. This would need a small refactor to export the options object.
- Tests of `decodeSessionCookieValue` with a tampered signature, a wrong length, and extra dots.

## 2. `tests/validation-boundary.test.ts`: "createApplicationSchema rejects malformed borrower input"

**How it works:** `safeParse` on a payload with six bad fields at once (short purpose, negative amount, one-letter first name, empty last name, invalid email, zero income) (`:9-19`). It asserts `success === false` (`:21`).

**What it proves:** At least one of those rules fires.

**What it does not prove:** Which one. Removing any five of the six rules would still pass. The workflow schemas (`externalEventSchema`, `decisionSchema` with `.exclude(["PENDING"])`, `resolveConditionSchema`) are untested.

**Better coverage:** One bad field per case, asserting `result.error.issues[0].path`. Also a valid payload that must pass.

## 3. `tests/workflow-transition.test.ts`: "application cannot disburse while an approval condition is still open"

**How it works:** It builds a snapshot (`:12-26`): intake done, all three verifications `PASSED`, `APPROVED` with `approvedAt`, and one `OPEN` condition. It asserts that `reconcileWorkflow` returns `CONDITIONS` (`:28`) and that `assertCanDisburse` throws the exact message (`:29-31`).

**What it proves:** Rule 8 (`src/services/workflow-reconciliation-service.ts:115-124`) and the disbursement guard work together.

**What it does not prove:** The other nine rules, rule *ordering*, or that `disburseApplication` actually calls the guard. The service is not exercised.

**Better coverage:** A `describe.each` over the rule table in `docs/architecture/domain-model.md`, one snapshot per row, plus ordering cases:
- `DECLINED` + `disbursedAt` gives `DENIED`. This documents the current policy, whichever way you decide it should go.
- `REFER` + a `FAILED` condition gives `CREDIT_DECISIONING`.
- A `FAILED` verification after approval but before funding gives `VERIFICATION`.

## 4. `tests/data-isolation.test.ts`: "borrower visibility filter scopes reads to linked application parties"

**How it works:** It calls `buildApplicationVisibilityWhere` with a borrower session and `toEqual`s the exact `{ parties: { some: { userId } } }` object (`:9-24`).

**What it proves:** The borrower predicate's exact shape. Any loosening, such as adding `OR createdById`, fails it.

**What it does not prove:**
- The servicing branch (`application-repository.ts:93-101`) and the staff branch (`{}`).
- That every read path actually uses the predicate.
- That `canReadApplication` agrees with it (it does not; see `docs/architecture/auth-and-permissions.md`).

**Better coverage:** Tests for the servicing and staff branches. A database-backed test with two borrowers asserting that `GET /api/applications/:id` returns 404 across them.

## 5. `tests/runtime-workflow-reconciliation-lab.test.mjs` (runtime lab, not Vitest)

**How it runs:** `node:test`. `loadTypeScript()` (`tests/helpers/load-typescript.mjs`) strips types from the real `src/services/workflow-reconciliation-service.ts` and evaluates it in a `vm` context (`:7`). Nothing is stubbed, because the module is pure. The fixtures start from a fully approved, verified, unfunded snapshot (`:10-20`) and override one or two facts per case.

**Eight cases, mapped to the rule table in `docs/architecture/domain-model.md`:**
- `:22-26`: `DECLINED` + `deniedAt` + `disbursedAt` gives `DENIED`. This pins rule 1's precedence over funding, which means **the lab treats "decline outranks funding" as intended policy**. The senior-review concern in this repo's docs is about `recordDecision` *allowing* such a decision on a funded file, not about the reconciler's ordering.
- `:28-32`: hand-off outranks disbursement (rule 2 over rule 3). The `assertCanDisburse` call at `:31` uses a literal `APPROVED` fixture, so it only proves the guard does not throw on `APPROVED`.
- `:34-38`: a missing verification gives `VERIFICATION` (rule 5).
- `:40-44`: a `FAILED` condition gives `CONDITIONS` with the title in the reason (rule 7).
- `:46-50`: an `OPEN` condition gives `CONDITIONS`, and `assertCanDisburse` throws (rule 8).
- `:52-56`: approved gives `APPROVED` (rule 9), and `PENDING` gives `CREDIT_DECISIONING` (rule 6).
- `:58-61`: funded only gives `DISBURSEMENT`, and incomplete intake gives `INTAKE` (rules 3 and 4).
- `:62-66`: a `FAILED` credit pull gives `VERIFICATION` naming `CREDIT_PULL`, and `REFER` gives `CREDIT_DECISIONING`.

**What it closes:** Together with test 3, every rule except the fallback (rule 10) has at least one case. `astraupskill/VERIFICATION.md` says the same about the fallback.

**What it does not prove:** Anything outside the pure function. That includes command guards (`recordDecision` at `INTAKE`), the sequence check, transactions, routes, and authorization.

## Defects described in these docs that no test would catch

| Defect | Location | Test that would catch it |
| --- | --- | --- |
| Anonymous login as any user | `src/app/api/session/login/route.ts:13` | Route test: anonymous POST should be refused outside demo mode |
| Equal provider sequence re-applies | `application-command-service.ts:347` | Service test with a stubbed repository: same sequence, different status, assert no update |
| Decision accepted on a funded file (which then reconciles to `DENIED`) | `application-command-service.ts:408-410` | Service test. The lab (`:22-26`) pins the reconciler ordering but not the command guard |
| Decision accepted at `INTAKE` | `application-command-service.ts:408-410` | Service test: `recordDecision` on an intake file should 400 |
| UI/server permission drift | `application-detail-client.tsx:82-91` | Shared table comparing the UI flags with `rolePermissions` |
| `publicId` collision gives 500 | `public-id.ts:12` | Service test with a stubbed generator returning a duplicate |
| Condition re-resolution | `application-command-service.ts:475-541` | Service test: resolve a `SATISFIED` condition, expect 400 |

## Exercises

1. **Goal:** Show that test 1 would survive deleting the decision route's permission.
   **Check:** `tests/auth-permissions.test.ts` imports only `createRouteHandler` (`:3`). It never imports `src/app/api/applications/[applicationId]/decision/route.ts`.
2. **Goal:** Pick the cheapest high-value test to add next.
   **Check:** The reconciler is already covered here by the lab. The next gap is the command guards. Write, on paper, a `recordDecision` test with a stubbed repository that returns an intake-stage aggregate, and assert a 400. Today it would fail, because `application-command-service.ts:408-410` lets it through.
