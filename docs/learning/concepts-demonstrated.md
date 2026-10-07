# Concepts Demonstrated

## Service layer
Where to look: `src/services/transaction-service.ts` — `updateStatus()`, `submitOffer()`, and `replaceCommissionSplits()` own business rules instead of route handlers or components.
Also see: `src/services/document-service.ts` for a narrower service around document lifecycle.
Risk if wrong: Business rules leak into routes and UI, making authorization and workflow behavior inconsistent.

## Repository pattern
Where to look: `src/repositories/prisma/prisma-transaction-repository.ts` — `findVisibleAggregateById()` and `replaceCommissionSplits()` isolate Prisma access behind a domain-oriented interface.
Also see: `src/services/ports/transaction-repository.ts` for the interface the service layer depends on.
Risk if wrong: Services become tightly coupled to ORM details and are much harder to test or review.

## Zod validation boundary
Where to look: `src/lib/validation/transactionSchemas.ts` — `updateTransactionStatusSchema` and `submitOfferSchema` validate request bodies before service logic.
Also see: `src/app/api/transactions/[id]/status/route.ts` for the route using `.parse()`.
Risk if wrong: Malformed input reaches the service layer and creates hard-to-debug downstream failures.

## Auth/session flow
Where to look: `src/lib/auth/session.ts` — `getOptionalSession()` resolves the acting user from cookie or test header.
Also see: `src/lib/http/route-context.ts` and `src/lib/http/with-route.ts` for request-context injection.
Risk if wrong: Every downstream permission decision operates on the wrong principal.

## Role-based access control
Where to look: `src/lib/permissions/policies.ts` — `canManageWorkflow()` and `canManageCommissions()` define role-plus-relationship access.
Also see: `src/lib/permissions/guards.ts` for the fail-fast wrappers used by services.
Risk if wrong: Same-role users gain access to resources that do not belong to them.

## Status/state transitions
Where to look: `src/lib/workflows/transactionWorkflow.ts` — `assertValidTransactionTransition()` enforces the transaction state graph.
Also see: `src/lib/workflows/documentWorkflow.ts` for the document lifecycle equivalent.
Risk if wrong: The system accepts impossible chronology and downstream operational assumptions become unreliable.

## Audit logging
Where to look: `src/services/transaction-service.ts` — `updateStatus()`, `submitOffer()`, `updateChecklistStatus()`, `updateMilestoneStatus()`, and `replaceCommissionSplits()` all call `transactionRepository.createAuditEvent()`.
Also see: `src/services/document-service.ts` for document audit events.
Risk if wrong: Operational and financial changes cannot be reconstructed after disputes or incidents.

## Persona-scoped response shaping
Where to look: `src/services/transaction-service.ts` — `sanitizeAggregateForViewer()` strips internal docs, **all** audit logs (it sets `auditLogs: []`, line 46 - not only internal ones), unrelated commission data, and checklist items flagged invisible to that persona, for buyer and seller views.
Also see: `src/services/dashboard-service.ts` for the dashboard-level version of the same idea.
Risk if wrong: Sensitive internal material leaks through otherwise valid transaction access.

## Query-level data isolation
Where to look: `src/repositories/prisma/prisma-transaction-repository.ts` — `buildTransactionVisibilityWhere()` is applied inside `findVisibleAggregateById()` and `listVisibleAggregates()`.
Also see: `tests/services/transaction-data-isolation.test.ts` for the behavior being guarded.
Risk if wrong: Cross-user data can leak even if later service code tries to filter the result.

## Background job design
Where to look: `src/jobs/signatureReminderJob.ts` — `collectSignatureReminders()` returns work items instead of sending notifications directly.
Also see: `src/repositories/prisma/prisma-transaction-repository.ts` `listPendingSignatureDocuments()` for the query side.
Risk if wrong: Scheduled work becomes non-idempotent and hard to test.

## Thin transport layer
Where to look: `src/app/api/transactions/[id]/documents/[documentId]/status/route.ts` — the route authenticates, validates, and delegates.
Also see: `src/lib/http/with-route.ts` for the shared route wrapper.
Risk if wrong: Routes accumulate business logic and drift away from consistent error and auth behavior.

## Multi-tenancy readiness without multi-tenancy
Where to look: `src/services/ports/transaction-repository.ts` and `src/repositories/prisma/prisma-transaction-repository.ts` — repositories already accept the current user as an explicit scoping input.
Also see: `docs/architecture/auth-and-permissions.md` for the documented future changes required to add `tenantId`.
Risk if wrong: Retrofitting tenant scoping later would require touching every query and service path instead of extending centralized seams.

---

# The concepts in the code, quoted and checked

The sections above say where to look. This half shows what you will find there, copied from the files, and what was done to confirm each claim. "Executed" means the code was loaded with `node --experimental-strip-types --test` in a scratch folder outside the repo (9 tests, all passing; see `../architecture/README.md`). "Read" means verified by reading only.

## Service layer - the guard sequence is the pattern

Every mutating `TransactionService` method has the same first three lines. `updateStatus()` (`src/services/transaction-service.ts:84-87`):

```ts
  async updateStatus(session: AuthenticatedSession, transactionId: string, nextStatus: TransactionStatus, note?: string) {
    const aggregate = await this.requireAggregate(transactionId, session);
    requireWorkflowManager(session, aggregate);
    assertValidTransactionTransition(aggregate.transaction.status, nextStatus);
```

Load the aggregate through a scoped repository call, apply a *who* guard, apply a *when* guard, then write. Once you see the pattern, the deviations are where the bugs are: `submitOffer()` has a *who* guard but no *when* guard (`:68-82`), `updateChecklistStatus()` and `updateMilestoneStatus()` skip the "does this child belong to the aggregate" step that `DocumentService.updateDocumentStatus()` performs (`src/services/document-service.ts:44-48`), and `createTransaction()` has no aggregate at all and does its own inline role check (`transaction-service.ts:59-61`). (Read.)

**Check yourself:** in `createTransaction()`, an AGENT passes when `session.user.id === input.agentId`. What stops an agent from naming any `brokerId`, `buyerId`, or `listingId` they like? Answer: nothing in the service; the Zod schema only checks the ids are non-empty strings (`src/lib/validation/transactionSchemas.ts:16-24`), and the database only checks that the referenced rows exist. An agent can open a transaction on a listing that belongs to a different agent.

## Repository pattern - and how the test fake mirrors it

The port is `src/services/ports/transaction-repository.ts:47-60` (12 methods). There are two implementations: `PrismaTransactionRepository` and the test double `tests/fixtures/fake-transaction-repository.ts`. The fake re-implements visibility in plain TypeScript (`fake-transaction-repository.ts:19-41`):

```ts
  async findVisibleAggregateById(transactionId: string, user: User) {
    if (transactionId !== this.aggregate.transaction.id) {
      return null;
    }

    if (user.role === "BROKER") {
      return this.aggregate;
    }
```

That is a teaching point in both directions: the port made the service testable without a database, *and* the isolation test therefore exercises the fake's scoping, not `buildTransactionVisibilityWhere()` (`src/repositories/prisma/prisma-transaction-repository.ts:57-71`). Deleting the `...buildTransactionVisibilityWhere(user)` spread at `prisma-transaction-repository.ts:90` would not fail any test. (Read.)

## Zod validation boundary - shape, not truth

`src/lib/validation/commissionSchemas.ts:17-31`:

```ts
export const updateCommissionSplitsSchema = z.object({
  splits: z
    .array(commissionSplitInputSchema)
    .min(1)
    .superRefine((splits, ctx) => {
      const total = splits.reduce((sum, split) => sum + split.percentage, 0);

      if (Math.round(total * 100) !== 10000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Commission percentages must add up to 100"
        });
      }
    })
});
```

**Executed** (lines 22 and 24 sliced from the file into a scratch predicate):

| Input percentages | Rejected? | Why it matters |
| --- | --- | --- |
| 60, 30 | yes | the shipped test case |
| 70, 30 | no | the seed |
| 33.33, 33.33, 33.34 | no | floating-point sum is handled by the `Math.round` |
| 70, 29.996 | **no** | `Math.round(9999.6) === 10000` - the check has a 0.005-point tolerance |
| 33.333, 33.333, 33.334 | **no** | passes validation; but `percentage` is `Decimal(5, 2)` (`prisma/schema.prisma:191`), so the stored rows are 33.33 x 3 = **99.99** |

What the schema does not check at all (read): that `recipientUserId` is a party to the deal or even a real user (only `.min(1)`, line 11); that recipients are unique; that `amountCents` (line 13) has any relationship to `percentage`. The UI demonstrates the last gap: it always sends `amountCents: 2572500` and `1102500` regardless of the percentages typed (`src/components/transactions/transaction-detail-client.tsx:226` and `:232`), so "Recalculate splits" with 50/50 stores amounts that still reflect 70/30.

## Auth/session flow

Quoted in full in `../architecture/auth-and-permissions.md`. The one-line summary: identity comes from `x-demo-user-id` if present, otherwise from the cookie, and is always mapped through `findDemoUser()` (`src/lib/auth/demoUsers.ts:18-24`). (Read.)

## Role-based access control - relationship checks

`src/lib/permissions/policies.ts:36-42`:

```ts
export function canManageWorkflow(user: User, aggregate: TransactionAggregate) {
  if (user.role === "BROKER") {
    return true;
  }

  return user.role === "AGENT" && aggregate.transaction.agentId === user.id;
}
```

`canManageCommissions()` (`:44-50`) is character-for-character the same body. **Executed:** the policy file was imported directly (it has only `import type` lines) and a persona matrix asserted; see `../architecture/auth-and-permissions.md` for the full table, including the non-assigned-broker inconsistency.

## Status/state transitions

Quoted with a diagram in `../architecture/domain-model.md`. **Executed:** both graphs were sliced from their files and asserted (the list of passing cases is in that doc). Key surprise: `assertValidTransactionTransition(x, x)` is accepted for every `x`, including terminal states.

## Audit logging - what is and is not atomic

`createAuditEvent()` is called from 8 places: `transaction-service.ts` lines 64, 77, 90, 107, 122, 139 (6 calls) and `document-service.ts` lines 29, 56 (2 calls). None of them shares a database transaction with the write it describes. In two of them (`:107`, `:122`) the audit row is written *before* the change. (Read; counted with grep for `createAuditEvent(` in `src/services/`.)

## Persona-scoped response shaping - written twice

`sanitizeAggregateForViewer()` (`src/services/transaction-service.ts:30-48`) and `filterTransactionForDashboard()` (`src/services/dashboard-service.ts:12-31`) have identical bodies. **Executed:** both functions were sliced out by line range and compared for all six test personas (broker, agent, two buyers, seller, unassigned agent) over the seed-shaped aggregate - deep-equal outputs every time. A future change to one (for example, hiding a new internal field) will silently not apply to the other. The fix is one shared function; `src/lib/permissions/policies.ts` is a natural home since it already owns visibility rules.

Also executed: for operators, `sanitizeAggregateForViewer()` returns the **same object reference** it was given (`transaction-service.ts:31-33`), so any later mutation of the returned value would mutate the repository's object. Harmless today because nothing mutates it; worth knowing before adding caching.

## Query-level data isolation

Quoted in `../architecture/auth-and-permissions.md`. What to remember: the *read* paths are scoped (`prisma-transaction-repository.ts:74-101`), the *write* paths by primary key are not (`:138-193`). The services compensate for documents but not for checklist items or milestones.

## Background job design

`src/jobs/signatureReminderJob.ts:10-20` is pure selection plus mapping. It has no caller (grep), so treat it as a sketch: there is no idempotency key, no "last reminded at" field in the schema (`Document` has only `createdAt`/`updatedAt`, `prisma/schema.prisma:181-182`), so a scheduler running it hourly would remind about the same documents every hour.

## Thin transport layer

The thinnest route is `src/app/api/transactions/[id]/route.ts` - a 10-line handler (`:13-22`). The thickest is the impersonation route (`src/app/api/session/impersonate/route.ts:19-46`) because it builds its own error response and cookie. Every other route is: `requireAuthenticated` -> `schema.parse(await request.json())` -> `createServices()` -> one service call -> `ok`/`created`. `createServices()` (`src/services/service-factory.ts:15-25`) builds new repository and service instances on every request; they are stateless, and the Prisma client itself is a module-level singleton (`src/lib/db.ts:7-11`), so this costs object allocation only.

## Concept checks (Goal + Check)

1. **Junior - Goal:** find the line that prevents a client from forging the listing agent. **Check:** `src/services/listing-service.ts:23-26` overwrites `listingAgentId` with `session.user.id`; the senior note at `:22` says why.
2. **Junior - Goal:** count `createAuditEvent(` calls in services. **Check:** 8 (6 + 2), matching the list above.
3. **Mid - Goal:** close the commission tolerance. **Check:** compare in integer basis points (`Math.round(p * 100)` per split, then sum) and reject inputs with more than two decimals; the 29.996 and 33.333 rows above become rejections.
4. **Mid - Goal:** de-duplicate the persona projection. **Check:** `grep -c "auditLogs: \[\]" src/services/*.ts` reports a non-zero count for one file only (today it reports 1 for both `dashboard-service.ts` and `transaction-service.ts`).
5. **Senior - Goal:** add a test that fails if Prisma scoping is removed. **Check:** temporarily delete the spread at `prisma-transaction-repository.ts:90`; your new integration test (real Postgres) fails, the existing four tests still pass - proving the gap you closed.
