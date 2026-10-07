# Testing Rationale

`tests/api/listings-auth.test.ts` — `rejects buyers trying to create a listing`

This is the right auth test because it exercises a real protected route, not just a helper function. The failure mode it guards against is subtle but common: a valid authenticated session from the wrong persona reaches a mutation endpoint and the server trusts the UI to have hidden the button. A more complete production suite would add anonymous access coverage, broker success coverage, and a route-level assertion on the exact response body shape.

`tests/validation/commission-schema.test.ts` — `rejects splits that do not sum to one hundred percent`

This is worth a dedicated test because commission math bugs are expensive, socially painful, and easy to introduce when someone later tweaks the input structure. The bug class is "financial mutation accepted despite inconsistent aggregate constraints." A fuller production suite would also cover duplicate recipients, rounding edge cases, negative values, and a service-level integration path through `PUT /api/transactions/[id]/commission-splits`.

`tests/services/transaction-status-transition.test.ts` — `rejects an invalid backwards transition`

This is the smallest high-signal workflow test in the project because transaction state chronology is where CRUD apps stop being mere forms. The bug class is "invalid state machine transition accepted by server-side business logic." A stronger production suite would cover every allowed transition, terminal-state behavior, and audit log creation after successful transitions.

`tests/services/transaction-data-isolation.test.ts` — `does not return another buyer's transaction`

This is the important isolation test because it proves same-role users are still isolated principals. The bug class is "cross-customer data leak despite matching role name." A fuller suite would test agent-to-agent isolation, seller isolation, repository-level Prisma integration against a real test database, and document-level visibility differences inside otherwise valid transaction access.

## The suite, counted

| File | `test(...)` cases | Imports that need `node_modules` |
| --- | --- | --- |
| `tests/api/listings-auth.test.ts` | 1 | `next/server`, `vitest`, and (through the route) `zod` and `@prisma/client` |
| `tests/validation/commission-schema.test.ts` | 1 | `vitest`, `zod` |
| `tests/services/transaction-status-transition.test.ts` | 1 | `vitest` |
| `tests/services/transaction-data-isolation.test.ts` | 1 | `vitest` |

Four tests in four files, plus two fixtures (`tests/fixtures/fake-transaction-repository.ts`, `tests/fixtures/sample-data.ts`). The runner is `vitest run` (`package.json` script `test`), configured by `vitest.config.ts` to include `tests/**/*.test.ts` with a Node environment and the `@` alias. **None of the four was run for this pass: needs deps** (no `node_modules` in the checkout, and no installs were allowed).

## What each test actually executes

### `listings-auth.test.ts`

The test calls the real exported `POST` with a `NextRequest` carrying `x-demo-user-id: buyer-1` (`tests/api/listings-auth.test.ts:10-27`). Path through production code:

`withRoute` (`src/lib/http/with-route.ts:16-23`) -> `getOptionalSession` header branch (`src/lib/auth/session.ts:18-23`) -> `requireAuthenticated` -> `createListingSchema.parse` (body is valid) -> `createServices()` -> `ListingService.createListing` -> `requireListingManager` throws `ForbiddenError` (`src/lib/permissions/guards.ts:34-38`) -> `errorResponse` -> 403.

Two things the test proves *by accident*, worth knowing:

- It depends on the header path being honoured outside production. If you gate the header on `NODE_ENV === "test"`, this test keeps passing (vitest sets `NODE_ENV=test`); if you remove the header path entirely, this test fails with 401, not 403.
- `createServices()` runs before the guard, which constructs `PrismaListingRepository`, whose module imports `src/lib/db.ts`, which calls `new PrismaClient()` at import time (`db.ts:7`). So this test needs a *generated* Prisma client even though it never queries the database. A clean checkout without `prisma generate` fails here for reasons unrelated to authorization.

It asserts only `response.status` (`:29`), not the body. A regression that returned `403` with the wrong `error.code` would pass.

### `commission-schema.test.ts`

Pure Zod: `updateCommissionSplitsSchema.safeParse` on 60 + 30 (`tests/validation/commission-schema.test.ts:9-24`), expects `success === false`. The scratch harness reproduced this exact case with the predicate sliced from `src/lib/validation/commissionSchemas.ts` lines 22 and 24 (pass), and added cases the shipped test does not cover: 70 + 29.996 is **accepted**, and 33.333 x 3 is accepted although the `Decimal(5, 2)` column (`prisma/schema.prisma:191`) will store 99.99 in total.

### `transaction-status-transition.test.ts`

Constructs `TransactionService` with `FakeTransactionRepository` and calls `updateStatus` as `agent-1` with `"OFFER_SUBMITTED"` (`tests/services/transaction-status-transition.test.ts:11-21`). The fake returns the fixture aggregate whose status is `DUE_DILIGENCE` (`tests/fixtures/sample-data.ts:12`). Path: `requireAggregate` -> `requireTransactionViewer` (passes) -> `requireWorkflowManager` (passes, agent is assigned) -> `assertValidTransactionTransition("DUE_DILIGENCE", "OFFER_SUBMITTED")` throws `ConflictError`.

It does **not** prove that a valid transition writes an audit row: the fake's `createAuditEvent()` is an empty method (`fake-transaction-repository.ts:110`) that records nothing.

### `transaction-data-isolation.test.ts`

Calls `getTransactionDetail` as `buyer-2` for `txn-101` and expects `NotFoundError` (`tests/services/transaction-data-isolation.test.ts:11-20`). The `null` comes from the fake's own role checks (`fake-transaction-repository.ts:19-41`), not from `buildTransactionVisibilityWhere()` in the Prisma repository. So the test proves: "if the repository returns null, the service returns 404". It does not prove the Prisma query is scoped.

## What is not tested, ranked by what it would catch

Every row is a real code path verified by reading; none has a test today.

| # | Missing test | Would catch | Code under test |
| --- | --- | --- | --- |
| 1 | Checklist item from another deal is rejected | the cross-deal write in `updateChecklistStatus` | `src/services/transaction-service.ts:99-112` |
| 2 | Offer on a `DUE_DILIGENCE` deal is rejected | `submitOffer` bypassing the graph | `transaction-service.ts:68-82` |
| 3 | Same-status update writes no audit row | no-op audit noise | `transaction-service.ts:84-97`, `transactionWorkflow.ts:22-24` |
| 4 | Buyer/seller projection hides internal docs, foreign splits, hidden checklist items, audit logs | regressions in `sanitizeAggregateForViewer` | `transaction-service.ts:30-48` |
| 5 | Dashboard projection equals detail projection | drift between the two copies | `src/services/dashboard-service.ts:12-31` |
| 6 | Prisma scoping (integration, real DB) | removal of the spread at `prisma-transaction-repository.ts:90` | `prisma-transaction-repository.ts:57-101` |
| 7 | Document transition graph | `DRAFT -> SIGNED` acceptance | `src/lib/workflows/documentWorkflow.ts:11-28` |
| 8 | Anonymous request -> 401 | removal of `requireAuthenticated` in a route | any route, e.g. `src/app/api/dashboard/route.ts:14` |
| 9 | Malformed JSON -> currently 500 | the error-mapping gap | `src/lib/http/responses.ts:40-48` |

Rows 3 (graph part), 4, 5, and 7 are exactly what the scratch harness exercised with `node --test` - so they are known to behave as described today, but nothing in the repo will catch a regression.

## The scratch harness, reproducibly

For anyone who wants to repeat the dependency-free checks without installing packages, the method used for this pass was:

1. **Import directly** any file whose imports are all `import type` - here, `src/lib/permissions/policies.ts` and `src/domain/models.ts`. Node 22's `--experimental-strip-types` erases type-only imports, so the `@/` alias never needs resolving.
2. **Slice by line range** anything else: read the file, take lines N-M, write them into a temporary `.ts` module with a tiny stand-in for any runtime import (for the workflows, a local `class ConflictError extends Error {}`), and `import()` it. Because the text is read from the file at test time, the check runs the shipped code, and it breaks loudly if the lines move.
3. Run with `node --experimental-strip-types --test <file>`.

The run for this pass: **9 tests, 9 pass, 0 fail** (policies x3, transaction graph, document graph, persona projection, projection duplication, pending-documents predicate, commission rounding).

## Exercises (Goal + Check)

1. **Junior - Goal:** add the anonymous-access test for `GET /api/dashboard`. **Check:** a `NextRequest` with no header and no cookie gets `401`; note that under vitest `cookies()` from `next/headers` may need a request scope - if it throws, the response is 500, which is itself a finding to record.
2. **Junior - Goal:** extend the commission test with the 29.996 case. **Check:** with the current code your new assertion `expect(result.success).toBe(false)` fails - that is the point; then fix `commissionSchemas.ts` and watch it pass.
3. **Mid - Goal:** make `FakeTransactionRepository.createAuditEvent` record calls. **Check:** a test asserting exactly one `transaction.status_changed` event after `DUE_DILIGENCE -> CLEAR_TO_CLOSE`, and zero after a rejected transition.
4. **Mid - Goal:** write missing-test #1. **Check:** with a fake whose aggregate has `chk-101` only, calling `updateChecklistStatus(agent-1, "txn-101", "chk-999", "COMPLETED")` currently resolves (the fake's `updateChecklistStatus` returns `{ id: "chk-999", status }`, `fake-transaction-repository.ts:68-70`) - so the test fails today and passes once the service checks membership.
5. **Senior - Goal:** design the integration layer the build journal says is missing. **Check:** a plan that runs `prisma migrate` against a disposable Postgres, seeds with `prisma/seed.ts`, and runs rows 1, 2, and 6 of the table above against `PrismaTransactionRepository` - including what resets state between tests, since the seed deletes and recreates everything (`prisma/seed.ts:6-14`).
