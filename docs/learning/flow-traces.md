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

Caveat verified by grep: nothing in `src/` or `tests/` calls `collectSignatureReminders()` (`src/jobs/signatureReminderJob.ts:10-20`). There is no scheduler, cron route, or script entry for it in `package.json`. It is a shape to copy, not a running job. Also note that the job constructs `new PrismaTransactionRepository()` directly (`signatureReminderJob.ts:11`) rather than going through `createServices()` (`src/services/service-factory.ts:15-25`), and `listPendingSignatureDocuments()` (`src/repositories/prisma/prisma-transaction-repository.ts:243-254`) is the one repository read with **no** visibility scoping - correct for a system job, dangerous if a route ever reuses it.

## Line anchors for the flows above

| Flow | Key lines |
| --- | --- |
| Buyer loads detail | hook `src/hooks/use-transaction.ts:20-25`; route `src/app/api/transactions/[id]/route.ts:13-22`; service `src/services/transaction-service.ts:53-56`; scoped query `src/repositories/prisma/prisma-transaction-repository.ts:86-101`; mapper `src/repositories/prisma/mappers.ts:216-255` |
| Agent advances status | button `src/components/transactions/transaction-detail-client.tsx:94`; mutation `src/hooks/use-transaction-actions.ts:26-33`; service `transaction-service.ts:84-97`; graph `src/lib/workflows/transactionWorkflow.ts:11-32`; invalidation `use-transaction-actions.ts:18-23` |
| Buyer submits offer | button `transaction-detail-client.tsx:181-192`; mutation `use-transaction-actions.ts:34-41`; route `src/app/api/transactions/[id]/offers/route.ts:14-21`; schema `src/lib/validation/transactionSchemas.ts:26-30`; service `transaction-service.ts:68-82` |
| Seller rejected on splits | mutation `use-transaction-actions.ts:74-83`; schema `src/lib/validation/commissionSchemas.ts:17-31`; service `transaction-service.ts:129-144`; guard `src/lib/permissions/guards.ts:59-63` |
| Invalid transition (test) | `tests/services/transaction-status-transition.test.ts:8-22`; fixture status `tests/fixtures/sample-data.ts:12` |
| Signature reminders | `src/jobs/signatureReminderJob.ts:10-20`; query `prisma-transaction-repository.ts:243-254` |

**Correction to "Buyer submits an offer", step 4:** `submitOfferSchema` validates `amount` as a positive integer, `financingType` as a string of length >= 2, and `expirationDate` with `z.string().datetime()` (`transactionSchemas.ts:26-30`). It does not check that the expiration is in the future, and the UI's default value is the fixed string `"2026-04-20T17:00:00.000Z"` (`transaction-detail-client.tsx:20`). The service also sets the deal to `OFFER_SUBMITTED` without a transition check - see `../architecture/domain-model.md`.

**Correction to "Seller is rejected when trying to update commission splits", step 4 vs step 6:** the order of checks means a seller who sends splits that do *not* sum to 100 gets `400` (validation, route line 16 of `src/app/api/transactions/[id]/commission-splits/route.ts`), not `403`. Authorization is only reached with a well-formed body.

## Flow: Persona switch (new)

1. `src/components/dashboard/session-persona-switcher.tsx:12` - local state defaults to `"agent-1"`; the `<select>` is built from the client-side copy of `demoUsers` (`:41-45`).
2. `session-persona-switcher.tsx:19-22` - `fetchJson("/api/session/impersonate", { method: "POST", body: JSON.stringify({ userId }) })`.
3. `src/app/api/session/impersonate/route.ts:19-21` - the route parses `{ userId }` and calls `findDemoUser()`. There is no session check.
4. `impersonate/route.ts:39-43` - sets cookie `closinghub-demo-user` (`DEMO_SESSION_COOKIE`, `src/lib/auth/session.ts:15`) with `httpOnly: true`, `sameSite: "lax"`, `path: "/"`.
5. `session-persona-switcher.tsx:23-24` - `router.push("/dashboard")` then `router.refresh()`.
6. On the dashboard, `src/hooks/use-dashboard.ts:20-25` fetches `/api/dashboard`; the next request's `getOptionalSession()` reads the new cookie (`session.ts:25-27`).

Why this flow is worth tracing: it shows the full auth "system" in six steps. The persona list is imported into a client component (`session-persona-switcher.tsx:6`), so all five demo identities ship to the browser - fine for a demo, and a concrete illustration of why real identity data never belongs in a module that client code imports.

React Query detail: the provider sets `staleTime: 30_000` (`src/components/providers.tsx:13`). After switching persona, the dashboard query key is still `["dashboard"]` (`use-dashboard.ts:22`) - the key does not include the user. `router.refresh()` re-renders server components but does not clear the React Query cache, so for up to 30 seconds a client-side navigation can show the *previous* persona's cached dashboard. Not run (needs a browser and deps); derived from the two lines cited.

## Flow: Operator changes a document status, and the server says no (new)

1. `transaction-detail-client.tsx:262-278` - the status `<select>` is **uncontrolled** (`defaultValue={document.status}`) and fires `updateDocumentStatus.mutate` on change.
2. `use-transaction-actions.ts:66-73` - `PATCH /api/transactions/${transactionId}/documents/${documentId}/status`.
3. `src/app/api/transactions/[id]/documents/[documentId]/status/route.ts:14-26` -> `src/services/document-service.ts:37-63`.
4. `document-service.ts:53` -> `src/lib/workflows/documentWorkflow.ts:18-28` - picking `SIGNED` on a `DRAFT` document throws `ConflictError("Cannot move document from DRAFT to SIGNED")`.
5. `src/lib/http/client.ts:17-25` - `fetchJson` throws `Error(error.error?.message)`.
6. `use-transaction-actions.ts:72` - `onSuccess: invalidate` does not run; there is no `onError` (grep finds none in `src/`).
7. The component never reads `actions.updateDocumentStatus.error` or `isError`, so nothing is shown. Because the select is uncontrolled, it keeps displaying `SIGNED` while the server still has `DRAFT`, until something else refetches the transaction.

The same silence applies to every mutation in `useTransactionActions()`: all seven use `onSuccess: invalidate` and none has error handling (`use-transaction-actions.ts:26-83`).

## Flow: Dashboard counts (new)

1. `src/app/api/dashboard/route.ts:13-22` -> `src/services/dashboard-service.ts:39-65`.
2. `dashboard-service.ts:40-43` - listings and aggregates load in parallel, each scoped by the user (`src/repositories/prisma/prisma-listing-repository.ts:15-25` and `prisma-transaction-repository.ts:57-71`).
3. `dashboard-service.ts:45` - each aggregate passes through `filterTransactionForDashboard()` (`:12-31`), a copy of `sanitizeAggregateForViewer()`.
4. `dashboard-service.ts:48-61` - counts. `pendingDocuments` counts every document whose status is not `SIGNED` (`:54`), so `DRAFT`, `SENT_FOR_SIGNATURE`, **and `ARCHIVED`** documents all count as "docs in flight" (`src/components/dashboard/dashboard-shell.tsx:83`).

Worked numbers for the seed, by persona (derived from `prisma/seed.ts` and the predicates above; the document predicate and the filter were executed in the scratch harness):

| Persona | activeListings | openTransactions | pendingDocuments | pendingMilestones |
| --- | --- | --- | --- | --- |
| `agent-1` / `broker-1` | 1 | 1 | 1 (`doc-102` DRAFT) | 1 (`mil-102`) |
| `buyer-1` / `seller-1` | 1 | 1 | 0 (`doc-102` filtered as INTERNAL_ONLY) | 1 |
| `buyer-2` | 0 | 0 | 0 | 0 |

`activeListings` for the buyer is 1 because the listing repository lets buyers see a listing through its transaction (`prisma-listing-repository.ts:24`: `{ transaction: user.role === "BUYER" ? { buyerId: user.id } : { sellerId: user.id } }`), and `listing-101` is `UNDER_CONTRACT`, which is not `CLOSED` (`dashboard-service.ts:49`).

## Exercises (Goal + Check)

1. **Junior - Goal:** trace a seller loading the detail page and list what they will not see. **Check:** `doc-102` (INTERNAL_ONLY), `chk-101` (`visibleToSeller: false`), both commission splits, and all audit logs. The scratch harness asserts exactly this projection (`checklistItems` -> `["chk-102"]`, `documents` -> `["doc-101"]`, `commissionSplits` -> `[]`, `auditLogs` -> `[]`).
2. **Junior - Goal:** find where the dashboard and detail queries are invalidated after a mutation. **Check:** one function, `use-transaction-actions.ts:18-23`, shared by all seven mutations.
3. **Mid - Goal:** surface mutation errors. **Check:** forcing a `DRAFT -> SIGNED` change shows the server message in the UI and the select snaps back to the server value (make it controlled, or invalidate in `onSettled`).
4. **Mid - Goal:** make the dashboard cache per-persona. **Check:** the query key includes the user id or the persona switch calls `queryClient.clear()`; switching from `agent-1` to `buyer-2` never flashes agent data.
5. **Senior - Goal:** decide what "pending documents" means. **Check:** a one-line definition in code (for example `status === "DRAFT" || status === "SENT_FOR_SIGNATURE"`) and a test with an `ARCHIVED` document.
