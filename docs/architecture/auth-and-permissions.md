# Auth And Permissions

Auth flow:

- Session resolution starts in `src/lib/auth/session.ts` near `getOptionalSession()`. That function reads the demo session from the `closinghub-demo-user` cookie and also allows the `x-demo-user-id` request header for tests.
- Request context is assembled in `src/lib/http/route-context.ts` near `buildRouteContext()`, which attaches the session to every wrapped route.
- API routes use `src/lib/http/with-route.ts` near `withRoute()` so the session and error mapping happen the same way across endpoints.
- Persona switching for the practice app is handled in `src/app/api/session/impersonate/route.ts` near `POST`, which validates the target user ID and sets the cookie defined in `src/lib/auth/session.ts`.

Authorization enforcement:

- Generic session enforcement lives in `src/lib/permissions/guards.ts` near `requireAuthenticated()`. Route handlers like `src/app/api/dashboard/route.ts` call it before any service method runs.
- Role-and-relationship policy lives in `src/lib/permissions/policies.ts`. Important functions:
  `canViewTransaction()` checks the viewer against `aggregate.transaction.agentId`, `buyerId`, and `sellerId`.
  `canManageWorkflow()` allows brokers or the assigned agent.
  `canManageCommissions()` uses the same operator rule.
  `canViewDocument()` adds document visibility on top of transaction access.
- Service-layer guard application lives in:
  `src/services/listing-service.ts` near `createListing()` for listing creation permissions.
  `src/services/transaction-service.ts` near `getTransactionDetail()`, `submitOffer()`, `updateStatus()`, `updateChecklistStatus()`, `updateMilestoneStatus()`, and `replaceCommissionSplits()`.
  `src/services/document-service.ts` near `createDocument()` and `updateDocumentStatus()`.

Concrete permission examples:

- Buyers and sellers can only view transactions that belong to them because `src/repositories/prisma/prisma-transaction-repository.ts` scopes `findVisibleAggregateById()` with `buildTransactionVisibilityWhere(user)`, and `src/lib/permissions/guards.ts` then re-checks with `requireTransactionViewer()`.
- Buyers can submit offers only when `src/lib/permissions/guards.ts` `requireOfferSubmitter()` sees that `aggregate.transaction.buyerId === session.user.id`.
- Commission changes are limited to the assigned agent or broker because `src/services/transaction-service.ts` calls `requireCommissionManager()` before `replaceCommissionSplits()`.
- Internal-only documents stay hidden from buyers and sellers because `src/services/transaction-service.ts` strips them during `sanitizeAggregateForViewer()`, and `src/lib/permissions/policies.ts` also blocks access through `canViewDocument()`.

Where invalid requests get rejected:

- Unauthenticated access is rejected in `src/lib/permissions/guards.ts` `requireAuthenticated()`.
- Same-role-but-wrong-resource access is rejected in `src/lib/permissions/guards.ts` `requireTransactionViewer()`.
- Invalid document visibility access is rejected in `src/lib/permissions/guards.ts` `requireDocumentViewer()`.
- Unauthorized listing creation is rejected when `src/services/listing-service.ts` calls `requireListingManager()`.

Why auth is centralized this way:

- Route handlers such as `src/app/api/transactions/[id]/status/route.ts` stay thin; they only parse input and call a service.
- The service layer carries the business meaning of the permission. For example, `src/services/transaction-service.ts` knows why status transitions, commissions, and offers are restricted differently.
- The repository layer adds a second safety net by scoping queries themselves in `src/repositories/prisma/prisma-transaction-repository.ts`. That matters because hiding data after an unscoped query is a weaker posture than not fetching it in the first place.

Multi-tenancy note:

This codebase does not include tenant IDs yet. To add brokerage-level multi-tenancy later, the main changes would be:

- Add `tenantId` to tenant-owned models in `prisma/schema.prisma`, especially `User`, `Listing`, `Transaction`, `Document`, `CommissionSplit`, and `AuditLog`.
- Inject tenant context alongside session context in `src/lib/http/route-context.ts`.
- Extend `src/repositories/prisma/prisma-listing-repository.ts` and `src/repositories/prisma/prisma-transaction-repository.ts` so every query includes both actor scoping and `tenantId`.
- Separate platform-level impersonation concerns from org-level authorization in `src/lib/permissions/policies.ts` and `src/lib/permissions/guards.ts`.

The architecture is already prepared for that future because services take a session object and repositories already accept the current user as a scoping input instead of issuing unqualified queries.
