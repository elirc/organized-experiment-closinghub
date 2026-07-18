# Testing Rationale

`tests/api/listings-auth.test.ts` — `rejects buyers trying to create a listing`

This is the right auth test because it exercises a real protected route, not just a helper function. The failure mode it guards against is subtle but common: a valid authenticated session from the wrong persona reaches a mutation endpoint and the server trusts the UI to have hidden the button. A more complete production suite would add anonymous access coverage, broker success coverage, and a route-level assertion on the exact response body shape.

`tests/validation/commission-schema.test.ts` — `rejects splits that do not sum to one hundred percent`

This is worth a dedicated test because commission math bugs are expensive, socially painful, and easy to introduce when someone later tweaks the input structure. The bug class is "financial mutation accepted despite inconsistent aggregate constraints." A fuller production suite would also cover duplicate recipients, rounding edge cases, negative values, and a service-level integration path through `PUT /api/transactions/[id]/commission-splits`.

`tests/services/transaction-status-transition.test.ts` — `rejects an invalid backwards transition`

This is the smallest high-signal workflow test in the project because transaction state chronology is where CRUD apps stop being mere forms. The bug class is "invalid state machine transition accepted by server-side business logic." A stronger production suite would cover every allowed transition, terminal-state behavior, and audit log creation after successful transitions.

`tests/services/transaction-data-isolation.test.ts` — `does not return another buyer's transaction`

This is the important isolation test because it proves same-role users are still isolated principals. The bug class is "cross-customer data leak despite matching role name." A fuller suite would test agent-to-agent isolation, seller isolation, repository-level Prisma integration against a real test database, and document-level visibility differences inside otherwise valid transaction access.
