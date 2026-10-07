# Request Lifecycle

Request: Buyer loads a transaction detail page
1. `src/app/api/transactions/[id]/route.ts` — `GET` calls `requireAuthenticated(session)` and forwards the transaction ID to the transaction service.
2. `src/lib/http/with-route.ts` — `withRoute()` wraps the handler, builds route context, and catches mapped errors.
3. `src/lib/http/route-context.ts` — `buildRouteContext()` attaches the current session resolved from cookie or test header.
4. `src/services/transaction-service.ts` — `getTransactionDetail()` asks the repository for the visible aggregate and then applies `sanitizeAggregateForViewer()` to strip internal docs, commission data, and audit logs for non-operators.
5. `src/repositories/prisma/prisma-transaction-repository.ts` — `findVisibleAggregateById()` scopes the query with `buildTransactionVisibilityWhere(user)` before fetching the transaction aggregate.
6. Returns `200` with `{ user, transaction }`.

Request: Agent advances a transaction from `DUE_DILIGENCE` to `CLEAR_TO_CLOSE`
1. `src/app/api/transactions/[id]/status/route.ts` — `PATCH` parses the request body with `updateTransactionStatusSchema`.
2. `src/lib/http/with-route.ts` — `withRoute()` builds the auth-aware request context.
3. `src/lib/validation/transactionSchemas.ts` — `updateTransactionStatusSchema.parse()` rejects malformed or unknown status values.
4. `src/services/transaction-service.ts` — `updateStatus()` loads the aggregate, calls `requireWorkflowManager()`, and checks `assertValidTransactionTransition()`.
5. `src/lib/permissions/guards.ts` — `requireWorkflowManager()` ensures the caller is the assigned agent or a broker.
6. `src/lib/workflows/transactionWorkflow.ts` — `assertValidTransactionTransition()` rejects impossible state changes.
7. `src/repositories/prisma/prisma-transaction-repository.ts` — `updateTransactionStatus()` writes the new state and `createAuditEvent()` records the transition.
8. Returns `200` with `{ transaction }`.

Request: Broker adds a new internal commission document
1. `src/app/api/transactions/[id]/documents/route.ts` — `POST` parses the document payload with `createDocumentSchema`.
2. `src/lib/http/with-route.ts` — `withRoute()` standardizes context and error mapping.
3. `src/lib/validation/documentSchemas.ts` — `createDocumentSchema.parse()` validates title, kind, and visibility.
4. `src/services/document-service.ts` — `createDocument()` loads the transaction aggregate and applies `requireWorkflowManager()`.
5. `src/repositories/prisma/prisma-transaction-repository.ts` — `findVisibleAggregateById()` confirms the broker can access the transaction, and `createDocument()` persists the new record.
6. `src/repositories/prisma/prisma-transaction-repository.ts` — `createAuditEvent()` records `document.created`.
7. Returns `201` with `{ document }`.

Request: Buyer tries to create a listing and gets rejected
1. `src/app/api/listings/route.ts` — `POST` authenticates the request and parses the listing body with `createListingSchema`.
2. `src/lib/http/with-route.ts` — `withRoute()` ensures the handler runs inside the standard auth/error envelope.
3. `src/lib/validation/listingSchemas.ts` — `createListingSchema.parse()` accepts the payload shape because the input is well-formed.
4. `src/services/listing-service.ts` — `createListing()` calls `requireListingManager(session)`.
5. `src/lib/permissions/guards.ts` — `requireListingManager()` throws `ForbiddenError` because buyers are not allowed to create listings.
6. Returns `403` with `{ error: { code: "FORBIDDEN", message: ... } }`.

## Line anchors for the four traces above

The traces above name functions; this table pins each step to lines, so you can set breakpoints. All lines were re-read for this pass.

| Trace step | File:lines |
| --- | --- |
| Detail `GET` handler | `src/app/api/transactions/[id]/route.ts:13-22` |
| Route wrapper | `src/lib/http/with-route.ts:13-24` |
| Context build | `src/lib/http/route-context.ts:18-21` |
| Session resolution | `src/lib/auth/session.ts:17-34` |
| `getTransactionDetail()` | `src/services/transaction-service.ts:53-56` |
| `requireAggregate()` (transaction service) | `src/services/transaction-service.ts:146-155` |
| `sanitizeAggregateForViewer()` | `src/services/transaction-service.ts:30-48` |
| `findVisibleAggregateById()` | `src/repositories/prisma/prisma-transaction-repository.ts:86-101` |
| `buildTransactionVisibilityWhere()` | `src/repositories/prisma/prisma-transaction-repository.ts:57-71` |
| Status `PATCH` handler | `src/app/api/transactions/[id]/status/route.ts:14-26` |
| `updateTransactionStatusSchema` | `src/lib/validation/transactionSchemas.ts:32-35` |
| `updateStatus()` | `src/services/transaction-service.ts:84-97` |
| `requireWorkflowManager()` | `src/lib/permissions/guards.ts:53-57` |
| `assertValidTransactionTransition()` | `src/lib/workflows/transactionWorkflow.ts:21-32` |
| `updateTransactionStatus()` (repo) | `src/repositories/prisma/prisma-transaction-repository.ts:138-147` |
| `createAuditEvent()` (repo) | `src/repositories/prisma/prisma-transaction-repository.ts:231-241` |
| Documents `POST` handler | `src/app/api/transactions/[id]/documents/route.ts:14-21` |
| `createDocumentSchema` | `src/lib/validation/documentSchemas.ts:12-16` |
| `createDocument()` (service) | `src/services/document-service.ts:17-35` |
| `createDocument()` (repo) | `src/repositories/prisma/prisma-transaction-repository.ts:170-184` |
| Listings `POST` handler | `src/app/api/listings/route.ts:22-29` |
| `createListing()` (service) | `src/services/listing-service.ts:19-27` |
| `requireListingManager()` | `src/lib/permissions/guards.ts:34-38` |

**Correction to the "Broker adds a new internal commission document" trace:** step 4 says `createDocument()` "loads the transaction aggregate and applies `requireWorkflowManager()`". It does both, but in between, `requireAggregate()` (`src/services/document-service.ts:65-74`) also calls `requireTransactionViewer()`. The order inside the service is: scoped fetch -> `NotFoundError` if null -> `requireTransactionViewer` -> `requireWorkflowManager`. Also, the document is always created in `DRAFT` regardless of input (`prisma-transaction-repository.ts:178`), so "adds a new internal commission document" means "adds a DRAFT document with visibility INTERNAL_ONLY".

**Correction to the "Buyer tries to create a listing" trace:** step 1 says the route "authenticates the request and parses the listing body". The order matters for what status you get back: `requireAuthenticated()` runs first (`src/app/api/listings/route.ts:23`), then `createListingSchema.parse()` (`:24`), and only then the role check inside the service (`src/services/listing-service.ts:20`). So a buyer who sends an *invalid* body gets `400 VALIDATION_ERROR`, not `403` - validation is checked before authorization for this route. The existing test sends a valid body (`tests/api/listings-auth.test.ts:16-24`), which is why it sees `403`.

## Error mapping, end to end

Every failure leaves the system through `errorResponse()` (`src/lib/http/responses.ts:14-49`). The mapping is:

| Thrown | Where it comes from | HTTP | Body `error.code` |
| --- | --- | --- | --- |
| `UnauthorizedError` | `requireAuthenticated()` (`guards.ts:20-26`) | 401 | `UNAUTHORIZED` |
| `ForbiddenError` | any `require*` guard; `createTransaction()` (`transaction-service.ts:59-61`) | 403 | `FORBIDDEN` |
| `NotFoundError` | `requireAggregate()` in both services; missing document (`document-service.ts:46-48`) | 404 | `NOT_FOUND` |
| `ConflictError` | both workflow files | 409 | `CONFLICT` |
| `ZodError` | any `schema.parse()` in a route | 400 | `VALIDATION_ERROR`, plus `details: error.flatten()` |
| anything else | Prisma errors, `request.json()` on a non-JSON body | 500 | `INTERNAL_SERVER_ERROR` |

The `ValidationError` class (`src/lib/http/errors.ts:37-41`) exists but is never thrown; validation failures always arrive as `ZodError`. The impersonation route is the one place that builds an error body by hand (`src/app/api/session/impersonate/route.ts:24-32`, code `UNKNOWN_USER`, status 404) instead of throwing.

Two consequences worth knowing when debugging:

- **A malformed JSON body is a 500, not a 400.** `await request.json()` throws a `SyntaxError` before Zod sees anything; `SyntaxError` is neither `AppError` nor `ZodError`.
- **Unknown ids in nested routes are a 500, not a 404.** `PATCH /api/transactions/txn-101/checklists/does-not-exist` passes every guard (the guards check the transaction, not the item), then `prisma.checklistItem.update({ where: { id } })` (`prisma-transaction-repository.ts:150-153`) throws Prisma's "record to update not found", which falls through to the generic 500.

## Request: Agent toggles a checklist item (new trace)

This trace is not in the original set; it is the one with the most review findings.

1. `src/components/transactions/transaction-detail-client.tsx:108-115` - the checklist button is `disabled={!isOperator}` and toggles between `COMPLETED` and `PENDING` only (it never sends `WAIVED`).
2. `src/hooks/use-transaction-actions.ts:42-49` - `updateChecklist` sends `PATCH /api/transactions/${transactionId}/checklists/${payload.itemId}` with `{ status }`.
3. `src/app/api/transactions/[id]/checklists/[itemId]/route.ts:14-26` - `requireAuthenticated`, `updateChecklistItemSchema.parse`, then `transactionService.updateChecklistStatus(authenticated, params.id, params.itemId, body.status)`.
4. `src/lib/validation/transactionSchemas.ts:37-39` - `status: z.enum(checklistStatuses)`.
5. `src/services/transaction-service.ts:105` - `requireAggregate(transactionId, session)` scopes by the **transaction**.
6. `src/services/transaction-service.ts:106` - `requireWorkflowManager()`.
7. `src/services/transaction-service.ts:107-110` - `createAuditEvent(... "checklist.updated", { itemId, status })` - **written before the update**.
8. `src/services/transaction-service.ts:111` -> `src/repositories/prisma/prisma-transaction-repository.ts:149-156` - `prisma.checklistItem.update({ where: { id: itemId }, data: { status } })` - **not scoped to the transaction**.
9. Returns `200` with `{ item: { id, status } }`.

What can go wrong on this path, all verified by reading the lines cited:

- If step 8 throws (bad id), the audit row from step 7 already exists, so the log claims a change that never happened. There is no `prisma.$transaction` around the pair; the only multi-write transaction in the codebase is `replaceCommissionSplits()` (`prisma-transaction-repository.ts:195-229`).
- If `itemId` belongs to another deal, step 8 succeeds against that deal (see `auth-and-permissions.md`, finding 1).
- The milestone route (`src/app/api/transactions/[id]/milestones/[milestoneId]/route.ts`) is identical in shape, with one extra side effect: the repository sets `completedAt: status === "COMPLETED" ? new Date() : null` (`prisma-transaction-repository.ts:163`), so toggling a milestone back to `PENDING` erases when it was completed.

## Request: Buyer submits an offer (multi-write without a transaction)

`TransactionService.submitOffer()` (`src/services/transaction-service.ts:68-82`) performs three independent writes: `createOffer` (`:72-75`), `updateTransactionStatus` (`:76`), `createAuditEvent` (`:77-79`). If the second write fails, the offer exists but the deal status did not change; if the third fails, the deal moved with no audit trail, and the client receives a 500 for a request that mostly succeeded. Compare `replaceCommissionSplits()`, which wraps delete-and-recreate in `prisma.$transaction` (`prisma-transaction-repository.ts:196`) - but then writes its audit row outside that transaction (`transaction-service.ts:139-141`).

## Debugging scenarios

**Symptom:** `PATCH .../status` returns `409` with `Cannot move transaction from DUE_DILIGENCE to OFFER_SUBMITTED`. **Where:** `transactionWorkflow.ts:28-30`. **Cause:** working as intended - the graph has no backward edges.

**Symptom:** after a buyer's offer, the deal shows `OFFER_SUBMITTED` even though it was in `DUE_DILIGENCE`. **Where:** `transaction-service.ts:76`. **Cause:** `submitOffer()` writes the status without the graph check.

**Symptom:** the audit log shows `checklist.updated` for an item whose status did not change, and the API returned 500. **Where:** `transaction-service.ts:107-111`. **Cause:** audit-before-write plus a failed update (most likely an id that does not exist).

**Symptom:** a route returns `{ "error": { "code": "INTERNAL_SERVER_ERROR" } }` and nothing is logged. **Where:** `responses.ts:40-48`. **Cause:** the generic branch swallows the original error without `console.error`; add a log line there while debugging to see the real exception.

**Symptom:** in a newer Next.js version, every nested route fails with `Transaction not found` or Prisma errors about `undefined` ids. **Where:** `with-route.ts:19` passes `routeArgs?.params` through as-is and handlers read `params.id` synchronously. **Cause (probable):** `params` arriving as a Promise; `await` it inside `withRoute()` once, as `src/app/transactions/[id]/page.tsx:4` already does. Not run: needs deps.

## Exercises (Goal + Check)

1. **Junior - Goal:** predict the status code for `POST /api/listings` as `buyer-1` with `{ "listPrice": -5 }`. **Check:** `400` - `requireAuthenticated` passes, then `createListingSchema.parse` (`listingSchemas.ts:10-18`) throws `ZodError` before the role check.
2. **Junior - Goal:** predict the status for `PATCH /api/transactions/txn-101/status` as `seller-1` with `{ "nextStatus": "CLOSED" }`. **Check:** `403` - the seller can view the deal (`requireAggregate` succeeds), then `requireWorkflowManager` (`guards.ts:53-57`) throws before the graph check would have produced `409`.
3. **Mid - Goal:** make a non-JSON body a `400`. **Check:** `curl -X POST -d 'not json'` against any route returns `400 VALIDATION_ERROR`; the change lives in one place (`with-route.ts` or `responses.ts`), not in twelve route files.
4. **Mid - Goal:** make audit rows trustworthy for checklist and milestone updates. **Check:** the update happens before the audit call, and both are inside one `prisma.$transaction`; forcing the update to throw leaves no `checklist.updated` row.
5. **Senior - Goal:** move the request lifecycle to a single unit of work. **Check:** a design note listing which service methods need atomicity (at least `submitOffer`, `updateStatus`, `replaceCommissionSplits`, `createDocument`, `updateDocumentStatus`) and how the repository port would expose a transaction boundary without leaking Prisma types into services.
