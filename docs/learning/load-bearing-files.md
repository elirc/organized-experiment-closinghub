# Load-Bearing Files

## src/lib/auth/session.ts
- What it does: Resolves the current demo session from cookie or test header.
- What calls it: `src/lib/http/route-context.ts` and, indirectly, every route wrapped by `src/lib/http/with-route.ts`.
- What it calls: `src/lib/auth/demoUsers.ts`.
- What would break or become insecure if this file were wrong: Every route could mis-identify the actor, turning all authorization logic into theater.
- What a junior engineer would likely miswrite here: Trust a raw cookie string without mapping it to a known user record.

## src/lib/permissions/policies.ts
- What it does: Defines role-plus-relationship visibility rules for transactions, documents, and commissions.
- What calls it: `src/lib/permissions/guards.ts`.
- What it calls: `src/domain/models.ts`.
- What would break or become insecure if this file were wrong: Buyers, sellers, or agents could see deals that belong to someone else.
- What a junior engineer would likely miswrite here: Check only `user.role` and skip checking whether the user is the specific buyer, seller, or assigned agent.

## src/repositories/prisma/prisma-transaction-repository.ts
- What it does: Fetches and mutates the transaction aggregate while enforcing query-level ownership scoping.
- What calls it: `src/services/transaction-service.ts`, `src/services/document-service.ts`, and `src/jobs/signatureReminderJob.ts`.
- What it calls: `src/lib/db.ts`, Prisma query APIs, and `src/repositories/prisma/mappers.ts`.
- What would break or become insecure if this file were wrong: Cross-user data leaks would happen even if service-level filtering still existed.
- What a junior engineer would likely miswrite here: Use `findUnique({ where: { id } })` for transaction fetches and forget to include actor scoping.

## src/services/transaction-service.ts
- What it does: Owns transaction retrieval, offer submission, status transitions, checklist updates, milestone updates, and commission changes.
- What calls it: `src/app/api/transactions/route.ts`, `src/app/api/transactions/[id]/route.ts`, `src/app/api/transactions/[id]/status/route.ts`, `src/app/api/transactions/[id]/offers/route.ts`, `src/app/api/transactions/[id]/checklists/[itemId]/route.ts`, `src/app/api/transactions/[id]/milestones/[milestoneId]/route.ts`, and `src/app/api/transactions/[id]/commission-splits/route.ts`.
- What it calls: `src/lib/permissions/guards.ts`, `src/lib/workflows/transactionWorkflow.ts`, and `src/services/ports/transaction-repository.ts`.
- What would break or become insecure if this file were wrong: The platform could accept invalid workflow transitions, leak internal data to buyers or sellers, or let the wrong actor edit financial details.
- What a junior engineer would likely miswrite here: Put workflow checks in React components and leave the server with plain update calls.

## src/services/document-service.ts
- What it does: Owns document creation and document status transitions.
- What calls it: `src/app/api/transactions/[id]/documents/route.ts` and `src/app/api/transactions/[id]/documents/[documentId]/status/route.ts`.
- What it calls: `src/lib/permissions/guards.ts`, `src/lib/workflows/documentWorkflow.ts`, and `src/services/ports/transaction-repository.ts`.
- What would break or become insecure if this file were wrong: Internal-only documents could leak or documents could move through impossible e-sign states.
- What a junior engineer would likely miswrite here: Treat document status as a generic editable string.

## src/lib/workflows/transactionWorkflow.ts
- What it does: Defines the allowed transaction state graph.
- What calls it: `src/services/transaction-service.ts` in `updateStatus()`.
- What it calls: `src/lib/http/errors.ts`.
- What would break or become insecure if this file were wrong: Reporting, reminders, and human operations would stop matching the actual state of a deal.
- What a junior engineer would likely miswrite here: Allow any forward or backward movement because the UI dropdown looks constrained.

## src/app/api/listings/route.ts
- What it does: Shows the standard route shape for a protected CRUD boundary.
- What calls it: Listing consumers and `tests/api/listings-auth.test.ts`.
- What it calls: `src/lib/http/with-route.ts`, `src/lib/validation/listingSchemas.ts`, and `src/services/listing-service.ts`.
- What would break or become insecure if this file were wrong: A thin but important route guard could silently stop applying to listing creation.
- What a junior engineer would likely miswrite here: Put role checks directly in the route and drift away from the service-layer rule.

## src/hooks/use-transaction-actions.ts
- What it does: Collects transaction mutation transport and cache invalidation in one place.
- What calls it: `src/components/transactions/transaction-detail-client.tsx`.
- What it calls: `src/lib/http/client.ts` and the transaction REST routes.
- What would break or become insecure if this file were wrong: The UI could show stale post-mutation state and mislead users about what the backend accepted.
- What a junior engineer would likely miswrite here: Fire fetch calls inline from button handlers and forget to invalidate related query keys.

## src/jobs/signatureReminderJob.ts
- What it does: Demonstrates a background-safe selection pass for pending e-sign reminders.
- What calls it: Future schedulers or maintenance scripts; today it is primarily a teaching artifact.
- What it calls: `src/repositories/prisma/prisma-transaction-repository.ts`.
- What would break or become insecure if this file were wrong: Reminder jobs could duplicate side effects or select the wrong set of pending documents.
- What a junior engineer would likely miswrite here: Mix reminder selection and actual notification sending into a single opaque job.
- Correction: "What calls it" above is aspirational. A grep for `collectSignatureReminders` across `src/` and `tests/` finds only the definition (`src/jobs/signatureReminderJob.ts:10`). Nothing calls it today.

## src/lib/http/with-route.ts and src/lib/http/responses.ts (added)
- What they do: `withRoute()` (`with-route.ts:13-24`) builds the request context and funnels every thrown value into `errorResponse()` (`responses.ts:14-49`), which is the only place HTTP status codes for failures are decided.
- What calls them: all 12 route files under `src/app/api/` (13 exported handlers).
- What they call: `src/lib/http/route-context.ts` -> `src/lib/auth/session.ts`; `NextResponse` and `ZodError`.
- What would break or become insecure if wrong: if `errorResponse()` ever echoed `error.message` for unknown errors, Prisma messages (table names, constraint names) would reach clients. Today the generic branch returns a fixed message (`responses.ts:40-48`) - keep it that way, and add server-side logging there instead, because right now unknown errors are not logged anywhere.
- What a junior engineer would likely miswrite here: put `requireAuthenticated()` inside `withRoute()` "to save a line" - which would break the one intentionally public route, `src/app/api/session/impersonate/route.ts`.

## src/lib/http/errors.ts (added)
- What it does: defines `AppError` and five subclasses, each carrying a `statusCode` and a `code` (`errors.ts:8-47`).
- What calls it: guards, both services, both workflow files, `session.ts`.
- What would break if wrong: the status code a client sees. A guard that threw a plain `Error` would turn a 403 into a 500.
- A practical note discovered while building the scratch checks: the constructor uses TypeScript parameter properties (`public readonly statusCode: number` at `errors.ts:11-12`). Node's `--experimental-strip-types` refuses that syntax, so this file - and everything that imports it at runtime (guards, workflows, services) - cannot be loaded without a real TypeScript transform. `policies.ts` and `models.ts` can.

## Line anchors for the original entries

| File | The load-bearing lines |
| --- | --- |
| `src/lib/auth/session.ts` | 17-34 (`getOptionalSession`), especially the header branch at 18-23 |
| `src/lib/permissions/policies.ts` | 10-24 (`canViewTransaction`), 60-75 (`canViewDocument`) |
| `src/repositories/prisma/prisma-transaction-repository.ts` | 57-71 (scoping), 86-101 (scoped fetch), 195-229 (the only `$transaction`) |
| `src/services/transaction-service.ts` | 30-48 (projection), 146-155 (`requireAggregate`) |
| `src/services/document-service.ts` | 44-53 (find, view check, manage check, transition check - in that order) |
| `src/lib/workflows/transactionWorkflow.ts` | 11-19 (the graph) |
| `src/app/api/listings/route.ts` | 22-29 |
| `src/hooks/use-transaction-actions.ts` | 18-23 (invalidation) |
| `src/jobs/signatureReminderJob.ts` | 10-20 |

## Where the load is not carried (verified gaps)

These are places a reader might assume a load-bearing file protects them, but it does not. Each was confirmed by reading the cited lines.

| Assumption | Reality | Evidence |
| --- | --- | --- |
| "The transaction repository scopes everything by user" | Reads are scoped; writes by child id are not | scoped: `prisma-transaction-repository.ts:74-101`; unscoped: `:149-168` |
| "`transaction-service.ts` routes every status change through the workflow" | `submitOffer()` writes `OFFER_SUBMITTED` directly | `transaction-service.ts:76` |
| "Audit rows describe changes that happened" | Checklist and milestone audits are written first | `transaction-service.ts:107-111`, `:122-126` |
| "The tests protect query-level isolation" | They protect the fake's isolation | `tests/fixtures/fake-transaction-repository.ts:19-41` |
| "The header path is test-only" | It is honoured everywhere | `session.ts:18-23` |

## Dead code inventory

Found by grepping each exported name across `src/` and `tests/`:

| Export | Defined at | Callers |
| --- | --- | --- |
| `requireRole` | `src/lib/permissions/guards.ts:28` | none |
| `requireCommissionViewer` | `src/lib/permissions/guards.ts:65` | none (so `canViewCommission`, `policies.ts:52`, is reachable only through it - also effectively unused) |
| `requireSession` | `src/lib/auth/session.ts:36` | none |
| `ValidationError` | `src/lib/http/errors.ts:37` | none |
| `collectSignatureReminders` | `src/jobs/signatureReminderJob.ts:10` | none |

None of these is harmful. They matter to a reviewer because unused guards look like protection. Someone scanning `guards.ts` could reasonably believe commission reads are guarded by `requireCommissionViewer`; they are not - commission visibility is enforced only by the filter at `transaction-service.ts:38`.

## Exercises (Goal + Check)

1. **Junior - Goal:** pick any route and list every load-bearing file it touches, in order. **Check:** for `PATCH .../status`: route -> `with-route.ts` -> `route-context.ts` -> `session.ts` -> `demoUsers.ts` -> `guards.ts` (`requireAuthenticated`) -> `transactionSchemas.ts` -> `service-factory.ts` -> `transaction-service.ts` -> `prisma-transaction-repository.ts` -> `mappers.ts` -> `guards.ts`/`policies.ts` -> `transactionWorkflow.ts` -> back out through `responses.ts`.
2. **Mid - Goal:** decide which dead export to delete and which to wire up. **Check:** a one-line reason per row in the inventory above; at minimum `requireCommissionViewer` is either used by a commission read path or removed.
3. **Senior - Goal:** rank the load-bearing files by blast radius if they regress. **Check:** your top three include `session.ts` (every request's principal), `prisma-transaction-repository.ts` scoping (every read), and `responses.ts` (every error's status and every potential information leak).
