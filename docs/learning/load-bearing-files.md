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
