# Flow Traces

## Flow: Buyer loads their transaction detail
1. `src/components/transactions/transaction-detail-client.tsx` — component mounts and calls `useTransaction(transactionId)`.
2. `src/hooks/use-transaction.ts` — `useQuery()` fires `fetchJson("/api/transactions/${transactionId}")`.
3. `src/app/api/transactions/[id]/route.ts` — `GET` route handler runs inside `withRoute()`.
4. `src/lib/http/with-route.ts` — `withRoute()` calls `buildRouteContext(request)`.
5. `src/lib/http/route-context.ts` — `buildRouteContext()` calls `getOptionalSession(request)`.
6. `src/lib/auth/session.ts` — `getOptionalSession()` resolves the current actor.
7. `src/lib/permissions/guards.ts` — `requireAuthenticated()` rejects anonymous access.
8. `src/services/transaction-service.ts` — `getTransactionDetail()` calls `requireAggregate()` and then `sanitizeAggregateForViewer()`.
9. `src/repositories/prisma/prisma-transaction-repository.ts` — `findVisibleAggregateById()` scopes the query with `buildTransactionVisibilityWhere(user)`.
10. `src/repositories/prisma/mappers.ts` — `mapTransactionAggregate()` converts ORM rows into domain types.
11. Returns `{ user, transaction }`.

## Flow: Agent advances a deal to clear-to-close
1. `src/components/transactions/transaction-detail-client.tsx` — clicking the workflow button calls `actions.updateStatus.mutate({ nextStatus })`.
2. `src/hooks/use-transaction-actions.ts` — `updateStatus` mutation sends `PATCH /api/transactions/${transactionId}/status`.
3. `src/app/api/transactions/[id]/status/route.ts` — `PATCH` parses the body with `updateTransactionStatusSchema`.
4. `src/lib/validation/transactionSchemas.ts` — `updateTransactionStatusSchema.parse()` validates `nextStatus`.
5. `src/services/transaction-service.ts` — `updateStatus()` loads the aggregate, calls `requireWorkflowManager()`, then `assertValidTransactionTransition()`.
6. `src/lib/permissions/guards.ts` — `requireWorkflowManager()` confirms the viewer is the assigned agent or a broker.
7. `src/lib/workflows/transactionWorkflow.ts` — `assertValidTransactionTransition()` checks the allowed transition map.
8. `src/repositories/prisma/prisma-transaction-repository.ts` — `updateTransactionStatus()` persists the state change.
9. `src/repositories/prisma/prisma-transaction-repository.ts` — `createAuditEvent()` records `transaction.status_changed`.
10. `src/hooks/use-transaction-actions.ts` — `onSuccess` invalidates `["dashboard"]` and `["transaction", transactionId]`.

## Flow: Buyer submits an offer
1. `src/components/transactions/transaction-detail-client.tsx` — clicking the offer button calls `actions.submitOffer.mutate(...)`.
2. `src/hooks/use-transaction-actions.ts` — `submitOffer` sends `POST /api/transactions/${transactionId}/offers`.
3. `src/app/api/transactions/[id]/offers/route.ts` — route parses the payload with `submitOfferSchema`.
4. `src/lib/validation/transactionSchemas.ts` — `submitOfferSchema.parse()` validates amount, financing type, and expiration timestamp.
5. `src/services/transaction-service.ts` — `submitOffer()` calls `requireAggregate()` and then `requireOfferSubmitter()`.
6. `src/lib/permissions/guards.ts` — `requireOfferSubmitter()` verifies the current user matches `aggregate.transaction.buyerId`.
7. `src/repositories/prisma/prisma-transaction-repository.ts` — `createOffer()` inserts the offer.
8. `src/repositories/prisma/prisma-transaction-repository.ts` — `updateTransactionStatus()` moves the deal into `OFFER_SUBMITTED`.
9. `src/repositories/prisma/prisma-transaction-repository.ts` — `createAuditEvent()` records `offer.submitted`.
10. Returns `{ offer }`.

## Flow: Seller is rejected when trying to update commission splits
1. `src/components/transactions/transaction-detail-client.tsx` — if the UI were bypassed, a seller could still attempt `actions.replaceSplits.mutate(...)`.
2. `src/hooks/use-transaction-actions.ts` — `replaceSplits` sends `PUT /api/transactions/${transactionId}/commission-splits`.
3. `src/app/api/transactions/[id]/commission-splits/route.ts` — route parses the payload with `updateCommissionSplitsSchema`.
4. `src/lib/validation/commissionSchemas.ts` — `updateCommissionSplitsSchema.parse()` validates split shape and 100% total.
5. `src/services/transaction-service.ts` — `replaceCommissionSplits()` loads the aggregate and calls `requireCommissionManager()`.
6. `src/lib/permissions/guards.ts` — `requireCommissionManager()` throws `ForbiddenError` for a seller.
7. `src/lib/http/responses.ts` — `errorResponse()` converts that failure into a `403` JSON response.
8. Returns `{ error: { code: "FORBIDDEN", ... } }`.

## Flow: Invalid status transition is rejected
1. `tests/services/transaction-status-transition.test.ts` — the test calls `TransactionService.updateStatus()` directly.
2. `src/services/transaction-service.ts` — `updateStatus()` loads the aggregate from the fake repository and calls `assertValidTransactionTransition()`.
3. `src/lib/workflows/transactionWorkflow.ts` — `assertValidTransactionTransition()` sees that `DUE_DILIGENCE -> OFFER_SUBMITTED` is not allowed.
4. `src/lib/http/errors.ts` — `ConflictError` is thrown.
5. `tests/services/transaction-status-transition.test.ts` — the test asserts the service rejects with `ConflictError`.

## Flow: Background signature reminder selection
1. `src/jobs/signatureReminderJob.ts` — scheduler-facing code calls `collectSignatureReminders()`.
2. `src/repositories/prisma/prisma-transaction-repository.ts` — `listPendingSignatureDocuments()` selects documents with status `SENT_FOR_SIGNATURE`.
3. `src/repositories/prisma/mappers.ts` — `mapDocument()` normalizes the results into shared domain types.
4. `src/jobs/signatureReminderJob.ts` — the job maps the records into explicit reminder work items.
5. Returns an array of `{ documentId, transactionId, title }` ready for a separate notification layer.
