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
Where to look: `src/services/transaction-service.ts` — `sanitizeAggregateForViewer()` strips internal docs, internal audit logs, and unrelated commission data for buyer and seller views.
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
