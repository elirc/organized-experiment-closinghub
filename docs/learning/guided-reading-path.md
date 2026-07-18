# Guided Reading Path

## Step 1 — src/domain/models.ts
**Why read this:** This is the vocabulary of the whole codebase. The service layer, repository layer, hooks, and UI all agree on these shapes.
**What to look for:** `TransactionAggregate` is the key type because it shows that the app thinks in deal-level aggregates, not isolated tables.
**What to trace:** This file is imported by `src/services/transaction-service.ts`, `src/repositories/prisma/mappers.ts`, `src/hooks/use-dashboard.ts`, and `src/lib/permissions/policies.ts`.
**What a junior would likely miss:** The value of keeping domain-facing types separate from generated ORM types.

## Step 2 — prisma/schema.prisma
**Why read this:** It shows the normalized relational model behind the aggregate.
**What to look for:** `model Transaction`, `model Document`, `model CommissionSplit`, and the enum blocks that define workflow states.
**What to trace:** `prisma/seed.ts` uses this schema directly, and `src/repositories/prisma/prisma-transaction-repository.ts` queries across these relations.
**What a junior would likely miss:** The difference between the storage model here and the domain aggregate exposed to services and UI.

## Step 3 — src/lib/auth/session.ts
**Why read this:** Every request starts here from an auth perspective.
**What to look for:** `getOptionalSession()` resolving either the session cookie or the test-only `x-demo-user-id` header.
**What to trace:** `src/lib/http/route-context.ts` calls this, and `src/app/api/session/impersonate/route.ts` writes the cookie it reads.
**What a junior would likely miss:** How small session code should stay so auth does not become entangled with business logic.

## Step 4 — src/lib/http/with-route.ts
**Why read this:** It is the request wrapper that keeps routes consistent.
**What to look for:** The pattern of building a route context and converting thrown domain errors into JSON responses.
**What to trace:** Every route in `src/app/api/**/route.ts` calls `withRoute()`, which in turn calls `src/lib/http/route-context.ts` and `src/lib/http/responses.ts`.
**What a junior would likely miss:** The review value of one shared error-handling path instead of many copy-pasted try/catch blocks.

## Step 5 — src/lib/permissions/policies.ts
**Why read this:** This is where role-based access control becomes relationship-based authorization.
**What to look for:** `canViewTransaction()`, `canManageWorkflow()`, and `canViewDocument()`.
**What to trace:** `src/lib/permissions/guards.ts` wraps these policy checks, and services such as `src/services/document-service.ts` rely on those guards.
**What a junior would likely miss:** That same-role users still need per-resource isolation.

## Step 6 — src/lib/permissions/guards.ts
**Why read this:** This file turns policies into fail-fast guard rails.
**What to look for:** `requireTransactionViewer()`, `requireCommissionManager()`, and `requireDocumentViewer()`.
**What to trace:** `src/services/listing-service.ts`, `src/services/transaction-service.ts`, and `src/services/document-service.ts` all call into this file.
**What a junior would likely miss:** Why explicit failures are safer than silently filtering down a mutation.

## Step 7 — src/repositories/prisma/prisma-transaction-repository.ts
**Why read this:** This is the main data boundary for the transaction aggregate.
**What to look for:** `buildTransactionVisibilityWhere()` and `findVisibleAggregateById()`.
**What to trace:** `src/services/transaction-service.ts` and `src/services/document-service.ts` call it, and it maps results through `src/repositories/prisma/mappers.ts`.
**What a junior would likely miss:** The importance of scoping the query itself before any service-level filtering happens.

## Step 8 — src/services/transaction-service.ts
**Why read this:** This is the heaviest business-logic file in the project.
**What to look for:** `getTransactionDetail()`, `submitOffer()`, `updateStatus()`, and `replaceCommissionSplits()`.
**What to trace:** It is called from the transaction API routes and it calls guards, workflow helpers, and the transaction repository.
**What a junior would likely miss:** That data shaping for personas belongs in the service layer when it is tied to business visibility, not in React components.

## Step 9 — src/lib/workflows/transactionWorkflow.ts
**Why read this:** It isolates the workflow graph from generic CRUD code.
**What to look for:** `allowedTransitions` and `assertValidTransactionTransition()`.
**What to trace:** `src/services/transaction-service.ts` calls it in `updateStatus()`, and `tests/services/transaction-status-transition.test.ts` verifies the rejection path.
**What a junior would likely miss:** Why a state machine deserves a dedicated file even when it is only a small map today.

## Step 10 — src/services/document-service.ts
**Why read this:** Documents are where visibility and workflow rules overlap most clearly.
**What to look for:** `createDocument()` and `updateDocumentStatus()`.
**What to trace:** These methods are called from `src/app/api/transactions/[id]/documents/route.ts` and `src/app/api/transactions/[id]/documents/[documentId]/status/route.ts`, and they call `src/lib/workflows/documentWorkflow.ts`.
**What a junior would likely miss:** That document lifecycle and document access are different concerns that both need enforcement.

## Step 11 — src/app/api/transactions/[id]/status/route.ts
**Why read this:** This route is a good example of a thin transport boundary.
**What to look for:** Validation first, then service call, no embedded business logic.
**What to trace:** It uses `src/lib/validation/transactionSchemas.ts`, `src/lib/http/with-route.ts`, and `src/services/transaction-service.ts`.
**What a junior would likely miss:** How much cleaner route files become once services own the real rules.

## Step 12 — src/hooks/use-transaction-actions.ts
**Why read this:** It shows the frontend boundary for all transaction mutations.
**What to look for:** Mutation definitions and the shared invalidation logic for `["dashboard"]` and `["transaction", transactionId]`.
**What to trace:** `src/components/transactions/transaction-detail-client.tsx` calls these hooks, and the hooks call the transaction API routes.
**What a junior would likely miss:** Cache invalidation is part of correctness, not just polish.

## Step 13 — src/components/transactions/transaction-detail-client.tsx
**Why read this:** This is the best place to see how the UI stays a client of backend rules.
**What to look for:** The component gates controls by `data.user.role`, but still relies on backend enforcement through the mutation routes.
**What to trace:** It calls `src/hooks/use-transaction.ts` and `src/hooks/use-transaction-actions.ts`, which call the REST routes.
**What a junior would likely miss:** UI gating is helpful, but it is never the security boundary.

## Step 14 — tests/api/listings-auth.test.ts
**Why read this:** It proves the route boundary rejects an authenticated but unauthorized user.
**What to look for:** The request uses `x-demo-user-id` and hits the real `POST` handler from `src/app/api/listings/route.ts`.
**What to trace:** The route flows into `src/services/listing-service.ts` and `src/lib/permissions/guards.ts`.
**What a junior would likely miss:** The difference between "not logged in" and "logged in as the wrong actor."

## Step 15 — docs/architecture/request-lifecycle.md
**Why read this:** It ties the files above together into full-stack flows.
**What to look for:** The ordered traces that list route, middleware-ish wrapper, validation, service, repository, and return shape.
**What to trace:** Use it as a map while stepping back through `src/app/api`, `src/lib`, `src/services`, and `src/repositories`.
**What a junior would likely miss:** Strong engineers keep a mental path through the system, not just isolated file knowledge.
