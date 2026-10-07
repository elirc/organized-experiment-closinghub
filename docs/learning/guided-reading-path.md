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
**What to look for:** `getOptionalSession()` resolving either the session cookie or the `x-demo-user-id` header. The header is *intended* for tests but is not restricted to them: it is checked first, on every request, in every environment (`src/lib/auth/session.ts:18-23`).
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

## Reading budget, by line range

The fifteen steps above cover most of the codebase. This table gives the exact span to read for each step so you can plan a session. Lines were re-checked for this pass.

| Step | File | Read lines | Size of the file |
| --- | --- | --- | --- |
| 1 | `src/domain/models.ts` | 8-48 (enums), 149-162 (`TransactionAggregate`) | 179 |
| 2 | `prisma/schema.prisma` | 74-136 (`User`, `Listing`, `Transaction`), 173-196 (`Document`, `CommissionSplit`) | 207 |
| 3 | `src/lib/auth/session.ts` | 17-34 | 45 |
| 4 | `src/lib/http/with-route.ts` + `src/lib/http/responses.ts` | 13-24 + 14-49 | 24 + 49 |
| 5 | `src/lib/permissions/policies.ts` | all | 75 |
| 6 | `src/lib/permissions/guards.ts` | 20-79 | 79 |
| 7 | `src/repositories/prisma/prisma-transaction-repository.ts` | 57-101, then 138-193 | 255 |
| 8 | `src/services/transaction-service.ts` | all | 156 |
| 9 | `src/lib/workflows/transactionWorkflow.ts` | 11-32 | 32 |
| 10 | `src/services/document-service.ts` | all | 75 |
| 11 | `src/app/api/transactions/[id]/status/route.ts` | 14-26 | 26 |
| 12 | `src/hooks/use-transaction-actions.ts` | 15-85 | 85 |
| 13 | `src/components/transactions/transaction-detail-client.tsx` | 50-53 (gating flags), then search for `disabled=` and `isOperator ?` | 367 |
| 14 | `tests/api/listings-auth.test.ts` | all | 31 |

The listed spans add up to well under the 1,685 lines those files contain in total. A careful first pass is two sittings.

## What each step looks like in the code

Short, exact excerpts so you know you are in the right place.

**Step 1** - the aggregate is a plain interface with no methods (`src/domain/models.ts:149-162`):

```ts
export interface TransactionAggregate {
  transaction: Transaction;
  listing: Listing;
  buyer: User;
  seller: User;
  agent: User;
  broker: User;
  offers: Offer[];
  checklistItems: ChecklistItem[];
  milestones: Milestone[];
  documents: DocumentRecord[];
  commissionSplits: CommissionSplit[];
  auditLogs: AuditEvent[];
}
```

"Aggregate" here means "the whole deal loaded at once", not a DDD aggregate root that guards its own invariants - the invariants live in services and workflow files. Every request that touches a deal loads all eleven relations through `transactionInclude` (`src/repositories/prisma/prisma-transaction-repository.ts:23-55`), even a checklist toggle.

**Step 7** - the scoping function is short enough to memorise (`prisma-transaction-repository.ts:57-71`):

```ts
function buildTransactionVisibilityWhere(user: User): Prisma.TransactionWhereInput {
  if (user.role === "BROKER") {
    return {};
  }

  if (user.role === "AGENT") {
    return { agentId: user.id };
  }

  if (user.role === "BUYER") {
    return { buyerId: user.id };
  }

  return { sellerId: user.id };
}
```

Compare it, line for line, with `canViewTransaction()` (`src/lib/permissions/policies.ts:10-24`). They encode the same rule twice - once as a SQL filter, once as a boolean - which is what lets `requireTransactionViewer()` act as a second check. If you change one, change the other.

**Step 12** - one invalidation function for all seven mutations (`src/hooks/use-transaction-actions.ts:18-23`):

```ts
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["transaction", transactionId] })
    ]);
  };
```

**Step 13** - the UI gating flags (`src/components/transactions/transaction-detail-client.tsx:51-53`):

```ts
  const viewerRole = data.user.role;
  const isOperator = viewerRole === "AGENT" || viewerRole === "BROKER";
  const isBuyer = viewerRole === "BUYER";
```

Note that `isOperator` is role-only: an *unassigned* agent would see operator controls. The server would then refuse (or, for that agent, never return the deal at all, because the scoped query hides it), which is the "UI is not the boundary" lesson in one line.

## Exercise ladder (Goal + Check)

Work these in order; each one builds on the reading steps named.

**Junior (steps 1-6)**

1. **Goal:** list the four personas and the one extra user, and say why the extra one exists. **Check:** `src/lib/auth/demoUsers.ts:10-16`; `buyer-2` has no deal and is used by `tests/services/transaction-data-isolation.test.ts:16` to prove buyer-to-buyer isolation.
2. **Goal:** for each `require*` guard in `guards.ts`, name the policy it wraps. **Check:** nine exported guards between lines 20 and 79. `requireAuthenticated` and `requireRole` wrap no policy function; the other seven map 1:1 to the seven `can*` functions imported at lines 10-18 (`requireListingManager` -> `canManageListing`, `requireTransactionViewer` -> `canViewTransaction`, `requireOfferSubmitter` -> `canSubmitOffer`, `requireWorkflowManager` -> `canManageWorkflow`, `requireCommissionManager` -> `canManageCommissions`, `requireCommissionViewer` -> `canViewCommission`, `requireDocumentViewer` -> `canViewDocument`).
3. **Goal:** explain why a buyer asking for `buyer-2`'s deal gets 404 and not 403. **Check:** the scoped query at `prisma-transaction-repository.ts:86-93` returns `null`, and `requireAggregate()` throws `NotFoundError` (`transaction-service.ts:149-151`) before `requireTransactionViewer()` runs.

**Mid (steps 7-11)**

4. **Goal:** find a service method that writes by a child id without confirming the child belongs to the deal. **Check:** `updateChecklistStatus()` (`transaction-service.ts:99-112`) or `updateMilestoneStatus()` (`:114-127`); compare `document-service.ts:44-48`, which does check.
5. **Goal:** find a state change that skips the state machine. **Check:** `transaction-service.ts:76` in `submitOffer()`.
6. **Goal:** run the policy file without installing anything. **Check:** `node --experimental-strip-types -e "import('./src/lib/permissions/policies.ts').then(p => console.log(p.canManageListing({ role: 'BUYER' })))"` from the repo root prints `false` (run on Node 22.16 for this pass). This works because `policies.ts` has only `import type` lines. The same trick fails for `guards.ts`, which imports `errors.ts` at runtime and therefore needs the `@/` alias resolved.

**Senior (steps 12-15)**

7. **Goal:** state every place the UI and the server disagree about who may do what. **Check:** at least: `isOperator` is role-only vs relationship-checked on the server; the offer button ignores deal status vs no server status check either; the document status select offers every status vs the server's graph.
8. **Goal:** propose the smallest change set that would make this safe to put real users on. **Check:** your list includes removing or gating the header path (`session.ts:18-23`) and the impersonation route, binding child ids to the aggregate, wrapping write+audit in one transaction, and replacing `demoUsers` with a real identity source.
