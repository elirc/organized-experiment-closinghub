# ClosingHub Architecture

> **Scope and honesty cap.** This guide set was expanded about 2.8x overall (6,002 -> ~16,800 words by `wc -w`), not 5-7x. The thinnest originals grew most - `testing-rationale.md` about 5x, the four architecture docs 3-4.6x - while the already-long `build-journal.md` and `guided-reading-path.md` grew less than 2x. The codebase is 82 tracked files: 56 under `src/`, 4 test files plus 2 fixtures under `tests/`, and 2 under `prisma/` (3,656 lines across `src/`, `tests/`, and `prisma/` by `wc -l`). The original docs were already ~6,000 words, so going further would mean restating the same 13 route handlers and 4 services in different words. Every file:line reference added in this pass was checked against the file at the time of writing; every code quote is copied, not paraphrased. Where something was executed, the doc says exactly what ran. Where something could not run (anything importing `next`, `zod`, `@prisma/client`, or `vitest` - there is no `node_modules`), the doc says "not run: needs deps".

ClosingHub is a Next.js App Router application for real estate transaction and deal management. The product shape is centered on one shared transaction record that changes visibility depending on whether the viewer is an agent, broker, buyer, or seller. The top-level design goal is to keep auth, validation, workflow rules, and persistence boundaries explicit so a reviewer can see where each responsibility lives.

Top-level folder map:

- `prisma/`
  `prisma/schema.prisma` defines the relational model for users, listings, transactions, offers, checklist items, milestones, documents, commission splits, and audit logs. `prisma/seed.ts` creates the demo users and one seeded transaction.
- `src/app/`
  Route handlers such as `src/app/api/transactions/[id]/status/route.ts` translate HTTP requests into service calls. UI entry points such as `src/app/dashboard/page.tsx` and `src/app/transactions/[id]/page.tsx` render client shells.
- `src/components/`
  Presentation logic lives here. `src/components/dashboard/dashboard-shell.tsx` renders the dashboard, while `src/components/transactions/transaction-detail-client.tsx` drives the detail workspace and calls React Query mutations.
- `src/domain/`
  `src/domain/models.ts` defines the shared domain-facing types used by services, repositories, hooks, and UI code so those layers do not directly depend on Prisma-generated types.
- `src/lib/`
  Cross-cutting boundaries live here: session resolution in `src/lib/auth/session.ts`, route wrapping in `src/lib/http/with-route.ts`, permission rules in `src/lib/permissions/policies.ts` and `src/lib/permissions/guards.ts`, request validation in `src/lib/validation/*.ts`, and workflow state rules in `src/lib/workflows/*.ts`.
- `src/repositories/`
  Prisma-backed persistence lives here. `src/repositories/prisma/prisma-transaction-repository.ts` is the main transaction aggregate access layer, including actor-specific visibility scoping.
- `src/services/`
  Business logic lives here. `src/services/transaction-service.ts` owns state transitions, offer submission, checklist/milestone updates, and commission changes. `src/services/document-service.ts` owns document lifecycle logic.
- `src/hooks/`
  React Query client boundaries live here. `src/hooks/use-dashboard.ts` and `src/hooks/use-transaction.ts` load server data, while `src/hooks/use-transaction-actions.ts` centralizes mutation transport.
- `src/jobs/`
  `src/jobs/signatureReminderJob.ts` demonstrates how async workflows can query pending e-sign work without coupling notification delivery to request handlers.
- `tests/`
  Tests are intentionally light but targeted. `tests/api/listings-auth.test.ts` exercises a real protected route boundary, while `tests/services/*.test.ts` cover workflow and isolation rules with a fake repository.
- `docs/`
  Architecture docs trace how requests move between the files above, and learning docs call out the files that carry the most design weight.

How the layers relate:

1. A client component such as `src/components/transactions/transaction-detail-client.tsx` triggers a hook from `src/hooks/use-transaction-actions.ts`.
2. The hook calls a REST route such as `src/app/api/transactions/[id]/documents/route.ts`.
3. The route is wrapped by `src/lib/http/with-route.ts`, which uses `src/lib/http/route-context.ts` and `src/lib/auth/session.ts` to build request context.
4. The route parses input with a Zod schema from `src/lib/validation/*.ts`.
5. The route calls a service from `src/services/service-factory.ts`.
6. The service enforces permission checks through `src/lib/permissions/guards.ts`, workflow rules through `src/lib/workflows/*.ts`, and persistence via a repository in `src/repositories/prisma/*.ts`.
7. The repository issues Prisma queries and maps ORM results back into the shared domain types in `src/domain/models.ts`.

## Size and shape, counted

| Area | Files | What is actually there |
| --- | --- | --- |
| `src/app/api/**/route.ts` | 12 | 13 exported handlers: `GET`/`POST` on listings, `GET` dashboard, `POST` impersonate, `POST` transactions, and per-transaction `GET`, `PATCH status`, `POST offers`, `PATCH checklist item`, `PATCH milestone`, `POST documents`, `PATCH document status`, `PUT commission-splits` |
| `src/services/` | 7 (incl. 2 ports) | `TransactionService` (156 lines) is the only large one |
| `src/repositories/prisma/` | 3 | `prisma-transaction-repository.ts` (255 lines) plus `mappers.ts` (255 lines) |
| `src/lib/` | 17 | auth (2), http (5), permissions (2), validation (4), workflows (2), `db.ts`, `utils.ts` |
| `tests/` | 4 test files, 2 fixtures | exactly 4 `test(...)` cases, one per file |

Counts come from `git ls-files` and from reading each route file; the handler list is the set of `export const GET|POST|PATCH|PUT` lines.

## The one wrapper every route goes through

All twelve route files export handlers built with `withRoute()`. This is the whole wrapper (`src/lib/http/with-route.ts:13-24`):

```ts
export function withRoute<TParams = never>(
  handler: (context: Awaited<ReturnType<typeof buildRouteContext>>, params: TParams) => Promise<Response>
) {
  return async (request: NextRequest, routeArgs?: { params: TParams }) => {
    try {
      const context = await buildRouteContext(request);
      return await handler(context, routeArgs?.params as TParams);
    } catch (error) {
      return errorResponse(error);
    }
  };
}
```

Three things follow from these 12 lines and are worth holding in your head while reading anything else:

1. **Authentication is not enforced here.** `buildRouteContext()` (`src/lib/http/route-context.ts:18-21`) only *resolves* an optional session. Each handler must call `requireAuthenticated(session)` itself. Eleven of the twelve route files do; `src/app/api/session/impersonate/route.ts` deliberately does not (see `auth-and-permissions.md`).
2. **Error mapping is total.** `errorResponse()` (`src/lib/http/responses.ts:14-49`) maps `AppError` subclasses to their `statusCode`, `ZodError` to `400`, and *everything else* - including Prisma errors such as "record to update not found" - to a generic `500`.
3. **`params` is passed through untouched.** Route handlers read `params.id` synchronously (for example `src/app/api/transactions/[id]/status/route.ts:20`). The page component, by contrast, treats params as a Promise (`src/app/transactions/[id]/page.tsx:3-4`: `const { id } = await params;`). `package.json` pins `next` to `^15.0.3`, where route-handler params became asynchronous; synchronous property access relies on Next 15's transitional compatibility behaviour. Not run: needs deps. Treat it as an upgrade risk, not a confirmed runtime bug.

## Verified findings index

These were found while re-checking the docs against the code. Each one is explained, with evidence, in the doc named in the last column.

| # | Finding | Evidence | Detailed in |
| --- | --- | --- | --- |
| 1 | Checklist and milestone updates never check that the item belongs to the transaction in the URL | `src/services/transaction-service.ts:99-127` passes `itemId`/`milestoneId` straight to `src/repositories/prisma/prisma-transaction-repository.ts:149-168`, which updates `where: { id }` only | `auth-and-permissions.md` |
| 2 | Checklist and milestone audit rows are written *before* the update they describe | `transaction-service.ts:107-111` and `:122-126` | `request-lifecycle.md` |
| 3 | `submitOffer()` moves the deal to `OFFER_SUBMITTED` without consulting the state machine | `transaction-service.ts:76` vs `updateStatus()` at `:87` | `domain-model.md` |
| 4 | The `x-demo-user-id` header is honoured in every environment and takes precedence over the cookie | `src/lib/auth/session.ts:18-23` | `auth-and-permissions.md` |
| 5 | Same-status "transitions" pass validation and still write a `transaction.status_changed` audit row | `src/lib/workflows/transactionWorkflow.ts:22-24`; UI default `nextStatus` is `"DUE_DILIGENCE"` (`transaction-detail-client.tsx:18`), which equals the seeded status | `domain-model.md` |
| 6 | The commission 100% check accepts 99.996%, and 3-decimal percentages pass validation but the column is `Decimal(5, 2)` | `src/lib/validation/commissionSchemas.ts:22-24`; `prisma/schema.prisma:191` | `concepts-demonstrated.md` |
| 7 | `filterTransactionForDashboard()` is a copy of `sanitizeAggregateForViewer()` | `src/services/dashboard-service.ts:12-31` vs `transaction-service.ts:30-48` | `concepts-demonstrated.md` |
| 8 | Mutation failures are invisible in the transaction UI | no `onError`/`isError` anywhere in `src/` (grep); document status uses an uncontrolled `defaultValue` select (`transaction-detail-client.tsx:265`) | `../learning/flow-traces.md` |
| 9 | Dead code: `requireRole`, `requireCommissionViewer`, `requireSession`, `ValidationError`, and `collectSignatureReminders` have no callers | grep across `src/` and `tests/` | `../learning/load-bearing-files.md` |

## What was executed for this pass

A scratch harness (outside the repo) loaded the dependency-free pieces with `node --experimental-strip-types --test` on Node 22.16:

- `src/lib/permissions/policies.ts` was imported **directly** - it has only `import type` lines, which type-stripping erases.
- `transactionWorkflow.ts` lines 11-32, `documentWorkflow.ts` lines 11-28, `transaction-service.ts` lines 30-48, `dashboard-service.ts` lines 12-31, and `commissionSchemas.ts` lines 22 and 24 were **copied by line range at test time** (the harness reads the file and slices the lines, so the code under test is the shipped text) with a stand-in `ConflictError` class. `errors.ts` itself cannot be loaded under strip-only mode because it uses constructor parameter properties (`public readonly statusCode`), which Node's type stripping rejects.
- Result: **9 tests, 9 pass, 0 fail.**

The four shipped vitest tests were **not run**: they import `vitest`, `next/server`, `zod`, or (through `createServices()`) `@prisma/client`. Not run: needs deps.

## How to read the rest

- New to the repo: `../learning/guided-reading-path.md`, then `request-lifecycle.md`.
- Reviewing security: `auth-and-permissions.md`, findings 1, 4, and 9 above.
- Changing workflow rules: `domain-model.md` (state graphs) and `../learning/testing-rationale.md` (what is and is not protected by tests).
