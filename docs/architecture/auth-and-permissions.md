# Auth And Permissions

Auth flow:

- Session resolution starts in `src/lib/auth/session.ts` near `getOptionalSession()` (lines 17-34). That function checks the `x-demo-user-id` request header **first** and, only if the header is absent, reads the `closinghub-demo-user` cookie. The header exists so tests can authenticate (`tests/api/listings-auth.test.ts:14`), but nothing in the code restricts it to tests - see "Verified findings" below.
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

The architecture is already prepared for that future because services take a session object and repositories already accept the current user as a scoping input instead of issuing unqualified queries. The one caveat: four repository methods do **not** take the user - `updateChecklistStatus`, `updateMilestoneStatus`, `updateDocumentStatus`, and `updateTransactionStatus` (`src/repositories/prisma/prisma-transaction-repository.ts:138-193`) update by primary key alone. Tenant scoping would have to be added there too, and finding 1 below shows that this gap already matters without tenants.

## The session code, quoted

`src/lib/auth/session.ts:17-34`:

```ts
export async function getOptionalSession(request?: NextRequest): Promise<AuthenticatedSession | null> {
  const headerUserId = request?.headers.get("x-demo-user-id") ?? undefined;

  if (headerUserId) {
    const headerUser = findDemoUser(headerUserId);
    return headerUser ? { user: headerUser } : null;
  }

  const cookieStore = await cookies();
  const userId = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  const user = findDemoUser(userId);

  if (!user) {
    return null;
  }

  return { user };
}
```

Read it for three behaviours:

1. **Header wins.** If `x-demo-user-id` is present, the cookie is never consulted - even when the header names an unknown user, the function returns `null` rather than falling back.
2. **Identity is always mapped to a known record.** `findDemoUser()` (`src/lib/auth/demoUsers.ts:18-24`) searches a hard-coded array of five users (`demoUsers.ts:10-16`). An arbitrary string cannot become a principal; it becomes `null`.
3. **The session object carries the whole user, including `role`.** Every policy decision downstream reads `session.user.role` and `session.user.id`; there is no second lookup against the database. The seeded `User` rows (`prisma/seed.ts:16-24`) and `demoUsers` are separate copies of the same five people, so they can drift.

## Policy matrix (executed)

`src/lib/permissions/policies.ts` imports only types, so it was loaded directly with `node --experimental-strip-types --test` and exercised against an aggregate shaped like the seeded `txn-101` (buyer `buyer-1`, seller `seller-1`, agent `agent-1`, broker `broker-1`). These rows are assertions that passed:

| Actor | `canViewTransaction` | `canSubmitOffer` | `canManageWorkflow` | `canViewCommission` |
| --- | --- | --- | --- | --- |
| `broker-1` (BROKER) | true | - | true | true |
| any other BROKER id | **true** | - | - | - |
| `agent-1` (assigned AGENT) | - | false | true | - |
| `agent-2` (unassigned AGENT) | false | - | false | - |
| `buyer-1` (assigned BUYER) | true | true | - | - |
| `buyer-2` (other BUYER) | false | - | - | - |
| `seller-1` (SELLER) | - | - | false | false |

("-" means the combination was not asserted, not that it is false.)

Document visibility, from `canViewDocument()` (`policies.ts:60-75`), against the two seeded documents:

| Viewer | `doc-101` (ALL_PARTIES, SIGNED) | `doc-102` (INTERNAL_ONLY, DRAFT) |
| --- | --- | --- |
| `seller-1` | visible | hidden |
| `buyer-2` | hidden (cannot view the transaction at all) | hidden |

**A subtle inconsistency the run confirmed:** for a `TRANSACTION_PARTIES` document, `canViewDocument()` compares ids only (`policies.ts:65-71`), so a BROKER who is *not* `aggregate.transaction.brokerId` gets `false` - while `canViewTransaction()` returns `true` for every BROKER (`policies.ts:11-13`). A non-assigned broker can therefore open the deal but not its party documents, and yet `canManageWorkflow()` (`policies.ts:36-39`) lets that same broker change document *status*. Whether "any broker" or "the assigned broker" is the intended rule is a product question; the code currently answers it three different ways.

## Verified findings

Each finding lists what was read or run to verify it.

### Finding 1 - checklist and milestone items are not bound to the URL's transaction

`src/services/transaction-service.ts:99-112`:

```ts
  async updateChecklistStatus(
    session: AuthenticatedSession,
    transactionId: string,
    itemId: string,
    status: ChecklistStatus
  ) {
    const aggregate = await this.requireAggregate(transactionId, session);
    requireWorkflowManager(session, aggregate);
    await this.transactionRepository.createAuditEvent(transactionId, session.user.id, "checklist.updated", {
      itemId,
      status
    });
    return this.transactionRepository.updateChecklistStatus(itemId, status);
  }
```

The permission checks are made against `transactionId`, but the write targets `itemId`, and nothing checks that `aggregate.checklistItems` contains `itemId`. The repository then updates by primary key alone (`prisma-transaction-repository.ts:149-153`: `where: { id: itemId }`). An agent assigned to deal A can therefore send `PATCH /api/transactions/<A>/checklists/<item-from-deal-B>` and change deal B's checklist; the audit row is filed under deal A. `updateMilestoneStatus()` (`transaction-service.ts:114-127` -> repository `:158-168`) has the same shape.

Contrast `DocumentService.updateDocumentStatus()`, which does the membership check (`src/services/document-service.ts:44-48`: `aggregate.documents.find((entry) => entry.id === documentId)` and `NotFoundError` if absent). The route file's own header even names the risk: `src/app/api/transactions/[id]/checklists/[itemId]/route.ts:5` says a junior would "Trust the UI to only send checklist items that belong to the requested transaction."

*Verified by:* reading the service, the repository, and the route. Not run end-to-end (needs Prisma and a database). The seed has only one transaction (`prisma/seed.ts:39-40`), so the demo cannot show it without creating a second deal.

### Finding 2 - the test header is not gated by environment

`session.ts:18-23` (quoted above) accepts `x-demo-user-id` on any request. There is no `NODE_ENV` check in `session.ts`, `route-context.ts`, or `with-route.ts` (read all three). Any client that can send a header can act as `broker-1`. For a demo with no real users this is a documented trade-off - `docs/learning/build-journal.md` Slice 2 already flags "the long-term risk of allowing the test header path to escape a non-test environment" - but it is the first thing to remove before anything real uses this auth layer.

### Finding 3 - the impersonation endpoint is unauthenticated by design

`src/app/api/session/impersonate/route.ts:19-46` never reads `session`; it validates `userId` with a local Zod schema (`:15-17`) and sets an `httpOnly`, `sameSite: "lax"` cookie (`:39-43`). That is how the persona switcher works (`src/components/dashboard/session-persona-switcher.tsx:19-22`). The file header acknowledges it (`:5`). Note what the cookie options omit: no `secure`, no `maxAge`/`expires` (so it is a browser-session cookie).

### Finding 4 - unused guards

`requireRole()` (`guards.ts:28-32`) and `requireCommissionViewer()` (`guards.ts:65-69`) are exported but have no callers in `src/` or `tests/` (grep). `requireSession()` (`session.ts:36-45`) is also uncalled, although the file header (`session.ts:3`) says server-rendered pages use it. None of these is a vulnerability; they are review noise, and `requireCommissionViewer` in particular suggests commission *reads* were meant to be guarded, whereas today commission visibility is handled only by filtering in `sanitizeAggregateForViewer()` (`transaction-service.ts:38`).

## Debugging scenarios

**Symptom:** a test sends `x-demo-user-id: buyer-1` *and* the browser cookie says `agent-1`; the request behaves as the buyer.
**Where to look:** `session.ts:18-23`. **Cause:** the header short-circuits before `cookies()` is read.

**Symptom:** every API call returns `401 UNAUTHORIZED` right after switching persona.
**Where to look:** the `Set-Cookie` from `impersonate/route.ts:39-43`, then `session.ts:25-27`. **Cause candidates:** the cookie name changed in one place but not the other (`DEMO_SESSION_COOKIE` is the single constant, `session.ts:15`, so check for a hard-coded string), or the user id is not in `demoUsers` - `findDemoUser()` returns `null`, which `requireAuthenticated()` (`guards.ts:20-26`) turns into 401.

**Symptom:** a broker sees a deal on the dashboard, opens a "transaction parties" document link, and gets `403 You cannot view this document` when changing its status.
**Where to look:** `document-service.ts:50` -> `guards.ts:71-79` -> `policies.ts:65-71`. **Cause:** the broker is not the deal's `brokerId`; see the inconsistency above.

**Symptom:** a buyer gets `404 Transaction not found` rather than `403` for someone else's deal.
**Where to look:** `transaction-service.ts:146-151`. **Cause:** by design - the scoped query returns `null` first, so the `403` in `requireTransactionViewer()` is a second line of defence that only fires if repository scoping is ever weakened. The isolation test asserts `NotFoundError` for exactly this reason (`tests/services/transaction-data-isolation.test.ts:20`).

## Exercises (Goal + Check)

1. **Junior - Goal:** list every route that skips `requireAuthenticated`. **Check:** `grep -rL "requireAuthenticated" src/app/api` prints exactly one file, `src/app/api/session/impersonate/route.ts`.
2. **Junior - Goal:** predict the result of `canViewDocument(seller-1, txn-101, doc-102)` before running anything. **Check:** `false` - `doc-102` is `INTERNAL_ONLY` (`prisma/seed.ts:115`), so the function falls through to `canManageWorkflow()` (`policies.ts:74`), which is false for a SELLER.
3. **Mid - Goal:** close finding 1 for checklists without touching the repository. **Check:** after your change, `updateChecklistStatus()` throws `NotFoundError` when `aggregate.checklistItems.some((item) => item.id === itemId)` is false, *before* `createAuditEvent` runs; mirror `document-service.ts:44-48`.
4. **Mid - Goal:** gate the header path. **Check:** with your change, a request carrying `x-demo-user-id` under `NODE_ENV=production` resolves from the cookie only, and `tests/api/listings-auth.test.ts` still passes under vitest (vitest sets `NODE_ENV=test`).
5. **Senior - Goal:** decide and encode one broker rule. **Check:** a table like the matrix above, with a "non-assigned broker" row, gives the same answer for view-transaction, view-party-document, and change-document-status - and a test pins it.
6. **Senior - Goal:** make repository writes scope-aware so finding 1 cannot recur. **Check:** every mutating method in `TransactionRepository` (`src/services/ports/transaction-repository.ts:50-58`) takes either the `transactionId` or the `User`, and the Prisma implementation includes it in the `where`.
