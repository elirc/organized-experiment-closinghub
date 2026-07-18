# ClosingHub Architecture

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
