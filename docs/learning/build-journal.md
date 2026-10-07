# Build Journal

## Stage 1 — Project framing
Built: The initial architecture direction for a backend-heavy real estate transaction workspace.
Decisions: Use a single transaction aggregate shape in `src/domain/models.ts` and a service/repository split instead of route-centric CRUD.
Why: The product's real complexity is permission-scoped workflow, not form rendering.

## Stage 2 — Stack decision
Built: Base project config in `package.json`, `tsconfig.json`, `tailwind.config.ts`, and `vitest.config.ts`.
Decisions: `Next.js + TypeScript + PostgreSQL + Prisma + Tailwind + Zod + React Query + REST`.
Why: The project is meant to teach explicit backend boundaries, and REST route handlers make the request lifecycle more visible than tRPC for this use case.

### Decision log — REST vs tRPC
Why this mattered: The API boundary determines how obvious auth, validation, and transport concerns will be to a learner.
Options:
- `tRPC`
  Pros: End-to-end inferred types, fast iteration, less client boilerplate.
  Cons: Easier to blur transport and business boundaries; weaker fit for request-lifecycle teaching.
- `REST route handlers`
  Pros: Clear HTTP boundary, explicit status codes, easy to document middleware/validation/service/repository flow.
  Cons: More boilerplate and more explicit client requests.
Choice: `REST route handlers`.
Why this won: The code needs to teach backend-oriented product engineering, and explicit request boundaries are part of that lesson.
What junior/mid/senior engineers notice:
- Junior: Fewer files can feel faster.
- Mid: The explicit boundary makes auth and validation easier to follow.
- Senior: The transport layer stays replaceable because services own the real logic.

## Stage 3 — Domain and schema
Built: `prisma/schema.prisma`, `prisma/seed.ts`, and `src/domain/models.ts`.
Decisions: No multi-tenancy in v1, but keep user-scoped repository methods so tenant scoping can be added later.
Why: Tenant complexity would add teaching noise unless every query and permission path handled it from day one.

### Decision log — Prisma vs Drizzle
Why this mattered: The persistence layer needed to be approachable for a junior-to-mid engineer while still showing realistic aggregate queries.
Options:
- `Prisma`
  Pros: Familiar in full-stack TS teams, strong relation querying ergonomics, clear generated client story.
  Cons: Generated types can tempt teams to couple services directly to ORM models.
- `Drizzle`
  Pros: SQL-like explicitness, excellent control over query shape, lightweight mental model for some teams.
  Cons: More query assembly overhead for a teaching project with many relational edges.
Choice: `Prisma`.
Why this won: The app benefits from clear relational querying and quick aggregate composition, while `src/domain/models.ts` protects the service layer from ORM lock-in.
What junior/mid/senior engineers notice:
- Junior: Prisma feels faster to get moving with.
- Mid: The domain model file prevents ORM bleed-through.
- Senior: The repository seam keeps a future migration feasible.

## Stage 4 — Auth, permissions, and request boundary
Built: `src/lib/auth/session.ts`, `src/lib/http/with-route.ts`, `src/lib/permissions/policies.ts`, `src/lib/permissions/guards.ts`, and `src/lib/validation/*.ts`.
Decisions: Centralize session resolution once, centralize policy once, and let routes stay thin.
Why: Corporate CRUD apps become unreviewable when every route invents its own auth and validation story.

### Decision log — Include multi-tenancy now or later
Why this mattered: Real estate systems often become brokerage- or org-scoped products.
Options:
- Add multi-tenancy now
  Pros: Realistic future-ready data model.
  Cons: Every query, every policy, and every doc becomes more complex immediately.
- Defer multi-tenancy but design for it
  Pros: Keeps current learning focus on auth, ownership, and workflow while preserving a future insertion point.
  Cons: Tenant-specific edge cases are only documented, not implemented.
Choice: Defer multi-tenancy, design for it.
Why this won: The requirements did not force tenant isolation, and explicit user-scoped repositories provide a clean path to add `tenantId` later.
What junior/mid/senior engineers notice:
- Junior: Fewer concepts to juggle in the first pass.
- Mid: Repository inputs already expose where `tenantId` would go.
- Senior: This avoids fake multi-tenancy that looks safe but misses half the queries.

## Stage 5 — Core business services and repositories
Built: `src/repositories/prisma/*.ts`, `src/services/listing-service.ts`, `src/services/dashboard-service.ts`, `src/services/transaction-service.ts`, `src/services/document-service.ts`, and `src/lib/workflows/*.ts`.
Decisions: Put transaction state and document state transitions into dedicated workflow files.
Why: Workflow rules are the highest-risk mutation rules in this domain and deserve their own review surface.

### Decision log — Where workflow logic should live
Why this mattered: Status transitions were one of the main domain requirements.
Options:
- Inline status logic in route handlers
  Pros: Minimal indirection.
  Cons: Repeated logic, weak testability, transport and business concerns mixed together.
- Inline status logic in services only
  Pros: Better than route-level logic, fewer files.
  Cons: The workflow graph itself becomes harder to scan and test independently.
- Dedicated workflow helpers called by services
  Pros: Clear state machine surface, focused tests, services stay readable.
  Cons: Slightly more structure.
Choice: Dedicated workflow helpers in `src/lib/workflows/transactionWorkflow.ts` and `src/lib/workflows/documentWorkflow.ts`.
Why this won: It makes invalid transitions obvious in both code review and tests.
What junior/mid/senior engineers notice:
- Junior: It can feel like "extra files."
- Mid: The state graph becomes easier to read than nested conditionals.
- Senior: Workflow code now has a stable home as the state machine grows.

## Stage 6 — UI and client transport
Built: `src/components/dashboard/dashboard-shell.tsx`, `src/components/transactions/transaction-detail-client.tsx`, `src/hooks/use-dashboard.ts`, `src/hooks/use-transaction.ts`, and `src/hooks/use-transaction-actions.ts`.
Decisions: Keep UI role-aware for ergonomics, but never let the UI be the security boundary.
Why: Hiding controls improves user experience; backend guards still own correctness.

## Stage 7 — Testing and docs
Built: `tests/**/*.test.ts`, `docs/architecture/*.md`, and `docs/learning/*.md`.
Decisions: Favor four high-signal tests over wide shallow coverage.
Why: The goal is to teach the failure modes that would matter most in production: auth, validation, workflow integrity, and data isolation.

## PR Slices

### Slice 1 — Domain, schema, and project foundation
Purpose: Establish the stack, data model, and shared domain vocabulary.
Novel logic files:
- `prisma/schema.prisma`
- `prisma/seed.ts`
- `src/domain/models.ts`
- `src/lib/auth/demoUsers.ts`
Reviewer focus:
- `prisma/schema.prisma`
  Verify the enum set and relational links around `Transaction`, `Document`, and `CommissionSplit`.
- `src/domain/models.ts`
  Verify `TransactionAggregate` really matches the product workflow shape.
- `prisma/seed.ts`
  Verify the seeded transaction exercises documents, milestones, checklist items, and commission splits.
What a stronger reviewer would flag: Whether the domain-facing types are drifting from the Prisma schema over time.

### Slice 2 — Auth, permissions, validation, and route wrapper
Purpose: Centralize request context, auth, RBAC, and request validation.
Novel logic files:
- `src/lib/auth/session.ts`
- `src/lib/http/with-route.ts`
- `src/lib/http/route-context.ts`
- `src/lib/permissions/policies.ts`
- `src/lib/permissions/guards.ts`
- `src/lib/validation/*.ts`
Reviewer focus:
- `src/lib/auth/session.ts`
  Verify `getOptionalSession()` resolves from a known user set and does not trust arbitrary identity strings.
- `src/lib/permissions/policies.ts`
  Verify the checks are relationship-aware, not just role-aware.
- `src/lib/validation/commissionSchemas.ts`
  Verify the 100% total check is enforced server-side.
What a stronger reviewer would flag: The long-term risk of allowing the test header path to escape a non-test environment without guardrails.

### Slice 3 — Repositories and services
Purpose: Implement the persistence and business-logic core for listings, transactions, documents, and dashboards.
Novel logic files:
- `src/repositories/prisma/prisma-listing-repository.ts`
- `src/repositories/prisma/prisma-transaction-repository.ts`
- `src/services/listing-service.ts`
- `src/services/dashboard-service.ts`
- `src/services/transaction-service.ts`
- `src/services/document-service.ts`
- `src/lib/workflows/transactionWorkflow.ts`
- `src/lib/workflows/documentWorkflow.ts`
Reviewer focus:
- `src/repositories/prisma/prisma-transaction-repository.ts`
  Verify `findVisibleAggregateById()` and `listVisibleAggregates()` both apply `buildTransactionVisibilityWhere(user)` before querying.
- `src/services/transaction-service.ts`
  Verify `sanitizeAggregateForViewer()` strips internal docs, audit logs, and unrelated commission data for buyers and sellers.
- `src/lib/workflows/transactionWorkflow.ts`
  Verify the allowed transition map matches the intended business chronology.
What a stronger reviewer would flag: Whether audit log creation should be wrapped transactionally with the write in future iterations.

### Slice 4 — REST routes and client hooks
Purpose: Expose the backend through thin route handlers and React Query hooks.
Novel logic files:
- `src/app/api/dashboard/route.ts`
- `src/app/api/listings/route.ts`
- `src/app/api/transactions/**/*.ts`
- `src/hooks/use-dashboard.ts`
- `src/hooks/use-transaction.ts`
- `src/hooks/use-transaction-actions.ts`
- `src/lib/http/client.ts`
Reviewer focus:
- `src/app/api/transactions/[id]/status/route.ts`
  Verify the route validates before delegating and does not duplicate service logic.
- `src/hooks/use-transaction-actions.ts`
  Verify every successful mutation invalidates both dashboard and detail query keys.
- `src/lib/http/client.ts`
  Verify non-2xx responses surface meaningful errors.
What a stronger reviewer would flag: The opportunity to standardize response types further if the API surface grows.

### Slice 5 — UI surfaces, background workflow, tests, and docs
Purpose: Build the operator/customer UI, show an async workflow example, and document the codebase as a learning artifact.
Novel logic files:
- `src/components/dashboard/dashboard-shell.tsx`
- `src/components/transactions/transaction-detail-client.tsx`
- `src/jobs/signatureReminderJob.ts`
- `tests/**/*.test.ts`
- `docs/architecture/*.md`
- `docs/learning/*.md`
Reviewer focus:
- `src/components/transactions/transaction-detail-client.tsx`
  Verify UI gating matches, but does not replace, backend enforcement.
- `src/jobs/signatureReminderJob.ts`
  Verify the job stays side-effect free and only emits work items.
- `tests/api/listings-auth.test.ts`
  Verify the test really exercises the route boundary and not a stubbed helper.
What a stronger reviewer would flag: The lack of full integration tests against a real Prisma test database before shipping beyond practice scope.

## Retrospective - checking the journal's review questions against the code

Each slice above ends with "Reviewer focus" questions. This section answers them from the code as it stands, so a learner can see which design intentions held up. Answers cite the lines read to verify them.

### Slice 1 answers

- *"Verify the enum set and relational links around `Transaction`, `Document`, and `CommissionSplit`."* Holds. The nine Prisma enums match the nine `as const` arrays in `src/domain/models.ts` value for value (compared by reading `prisma/schema.prisma:10-72` against `models.ts:8-48`). `Transaction.listingId` is `@unique` (`schema.prisma:112`), which makes listing-to-transaction one-to-one. No relation declares `onDelete`.
- *"Verify `TransactionAggregate` really matches the product workflow shape."* Holds, with a cost: every aggregate load includes all eleven relations (`src/repositories/prisma/prisma-transaction-repository.ts:23-55`), including the full audit log, even for a one-field checklist update.
- *"Verify the seeded transaction exercises documents, milestones, checklist items, and commission splits."* Holds: `prisma/seed.ts:49-150` creates one of each kind or more, including one INTERNAL_ONLY document (`:115`) and one checklist item hidden from the seller (`:68`), which is what makes persona differences visible in the demo.
- *"Whether the domain-facing types are drifting from the Prisma schema."* Nothing enforces it; see `../architecture/domain-model.md`.

### Slice 2 answers

- *"Verify `getOptionalSession()` resolves from a known user set."* Holds - both the header and cookie paths go through `findDemoUser()` (`src/lib/auth/session.ts:21` and `:27`).
- *"Verify the checks are relationship-aware, not just role-aware."* Holds for every policy except `canManageListing()` (`src/lib/permissions/policies.ts:28-30`), which is role-only by design (listing creation has no existing resource to relate to), and the BROKER branches, which grant access to *every* deal. Executed: the policy file was loaded directly with `node --experimental-strip-types --test` and a persona matrix asserted (see `../architecture/auth-and-permissions.md`).
- *"Verify the 100% total check is enforced server-side."* Holds, with a 0.005-point tolerance and no decimal-precision check. Executed; see `concepts-demonstrated.md`.
- *The flagged header risk.* Still open: `session.ts:18-23` has no environment check.

### Slice 3 answers

- *"Verify `findVisibleAggregateById()` and `listVisibleAggregates()` both apply `buildTransactionVisibilityWhere(user)`."* Holds (`prisma-transaction-repository.ts:76` and `:90`). But the question was too narrow: the *write* methods (`:138-193`) take ids only, and `updateChecklistStatus`/`updateMilestoneStatus` in the service do not compensate. That is the most serious gap in the codebase.
- *"Verify `sanitizeAggregateForViewer()` strips internal docs, audit logs, and unrelated commission data."* Holds - executed against a seed-shaped aggregate. The dashboard has its own copy (`src/services/dashboard-service.ts:12-31`), which was executed side by side and is currently identical.
- *"Verify the allowed transition map matches the intended business chronology."* Holds for `updateStatus()`. `submitOffer()` writes a status without the map (`src/services/transaction-service.ts:76`).
- *"Whether audit log creation should be wrapped transactionally."* Confirmed as a real issue, and slightly worse than the question implies: two call sites write the audit row *before* the change (`transaction-service.ts:107` and `:122`).

### Slice 4 answers

- *"Verify the route validates before delegating and does not duplicate service logic."* Holds for all 11 authenticated routes (each is `requireAuthenticated` -> `parse` -> one service call). Side effect: validation runs before authorization, so unauthorized callers with malformed bodies get `400`, not `403`.
- *"Verify every successful mutation invalidates both dashboard and detail query keys."* Holds - all seven mutations share `invalidate` (`src/hooks/use-transaction-actions.ts:18-23`). Unsuccessful mutations are not handled at all (no `onError` anywhere in `src/`).
- *"Verify non-2xx responses surface meaningful errors."* Half holds: `fetchJson()` throws with the server's message (`src/lib/http/client.ts:17-25`), but the transaction detail component never displays mutation errors.

### Slice 5 answers

- *"Verify UI gating matches, but does not replace, backend enforcement."* Holds in direction (backend is authoritative), not in detail: `isOperator` is role-only (`src/components/transactions/transaction-detail-client.tsx:52`), the offer button ignores deal status (`:182`), and the document-status select offers every status (`:273-277`).
- *"Verify the job stays side-effect free and only emits work items."* Holds (`src/jobs/signatureReminderJob.ts:10-20`). It is also never called.
- *"Verify the test really exercises the route boundary and not a stubbed helper."* Holds - it imports the real `POST` (`tests/api/listings-auth.test.ts:4`). It also needs a generated Prisma client to run, because `createServices()` runs before the guard.

## What the journal does not say

- **Why `withRoute` does not authenticate.** The journal says auth is centralised; in practice *session resolution* is centralised and *enforcement* is repeated in every route (`requireAuthenticated` appears in 11 of 12 route files). That was the right call here because the impersonation route must be public, but it should be written down as a decision.
- **Why there is no `$transaction` outside commission splits.** `replaceCommissionSplits()` is the only atomic multi-write (`prisma-transaction-repository.ts:196`). The journal's Stage 5 decision ("workflow rules are the highest-risk mutation rules") argues for wrapping status changes and their audit rows too.
- **Next 15 route params.** Route handlers read `params` synchronously through `withRoute()`, while the page awaits them (`src/app/transactions/[id]/page.tsx:3-4`). The journal's Stage 2 stack decision pins `next ^15.0.3` (`package.json`) without mentioning this. Not run: needs deps.

## Exercises (Goal + Check)

1. **Junior - Goal:** pick one "Reviewer focus" bullet and verify it yourself without reading this retrospective first. **Check:** your answer cites at least one file:line and matches the corresponding answer above.
2. **Mid - Goal:** write the missing decision-log entry "Where authentication is enforced". **Check:** it lists the two options (inside `withRoute`, or in each route) with one pro and one con each, and names `src/app/api/session/impersonate/route.ts` as the deciding constraint.
3. **Senior - Goal:** write a Slice 6 plan that closes the retrospective's open items. **Check:** it is ordered by risk - child-id binding first, header gating second, write+audit atomicity third - and each item names the test that proves it.
