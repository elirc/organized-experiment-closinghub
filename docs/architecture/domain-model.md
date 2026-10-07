# Domain Model

```mermaid
erDiagram
  User ||--o{ Listing : "acts as listing agent or broker"
  User ||--o{ Transaction : "acts as buyer seller agent broker"
  Listing ||--o| Transaction : "converts into"
  Transaction ||--o{ Offer : "receives"
  Transaction ||--o{ ChecklistItem : "tracks"
  Transaction ||--o{ Milestone : "advances through"
  Transaction ||--o{ Document : "stores"
  Transaction ||--o{ CommissionSplit : "allocates"
  Transaction ||--o{ AuditLog : "records"
  User ||--o{ Offer : "submits"
  User ||--o{ Document : "uploads"
  User ||--o{ CommissionSplit : "receives"
  User ||--o{ AuditLog : "acts in"
```

Entity ownership map:

- `User`
  Schema/model file: `prisma/schema.prisma` in the `model User` block.
  Primary service file: `src/lib/auth/session.ts` owns how a demo user becomes an authenticated session; persona-aware visibility then branches from `src/lib/permissions/policies.ts`.
- `Listing`
  Schema/model file: `prisma/schema.prisma` in the `model Listing` block.
  Primary service file: `src/services/listing-service.ts` owns listing creation and listing visibility entry points.
- `Transaction`
  Schema/model file: `prisma/schema.prisma` in the `model Transaction` block.
  Primary service file: `src/services/transaction-service.ts` owns detail retrieval, creation, workflow transitions, checklist updates, milestone updates, and commission updates.
- `Offer`
  Schema/model file: `prisma/schema.prisma` in the `model Offer` block.
  Primary service file: `src/services/transaction-service.ts` owns `submitOffer()`.
- `ChecklistItem`
  Schema/model file: `prisma/schema.prisma` in the `model ChecklistItem` block.
  Primary service file: `src/services/transaction-service.ts` owns `updateChecklistStatus()`.
- `Milestone`
  Schema/model file: `prisma/schema.prisma` in the `model Milestone` block.
  Primary service file: `src/services/transaction-service.ts` owns `updateMilestoneStatus()`.
- `Document`
  Schema/model file: `prisma/schema.prisma` in the `model Document` block.
  Primary service file: `src/services/document-service.ts` owns `createDocument()` and `updateDocumentStatus()`.
- `CommissionSplit`
  Schema/model file: `prisma/schema.prisma` in the `model CommissionSplit` block.
  Primary service file: `src/services/transaction-service.ts` owns `replaceCommissionSplits()`.
- `AuditLog`
  Schema/model file: `prisma/schema.prisma` in the `model AuditLog` block.
  Primary service file: `src/services/transaction-service.ts` and `src/services/document-service.ts` create audit events through `transactionRepository.createAuditEvent()`.

Relationship notes tied to the code:

- The product uses a single transaction aggregate boundary instead of many disconnected mini-entities. You can see that in `src/domain/models.ts` where `TransactionAggregate` includes listing, parties, offers, checklist items, milestones, documents, commission splits, and audit logs.
- Visibility is relationship-driven, not role-name-driven alone. `src/lib/permissions/policies.ts` checks whether the current user is the specific buyer, seller, or assigned agent for the aggregate being viewed.
- Persistence is intentionally normalized in `prisma/schema.prisma`, but the service layer works with `TransactionAggregate` so routes and components can reason in deal-level terms instead of stitching many tables together.

## Where the vocabulary is defined twice

Every enum exists in two places: as a Prisma `enum` and as a TypeScript `as const` array. For example, the transaction status list is `prisma/schema.prisma:24-32` and `src/domain/models.ts:14-23`:

```ts
export const transactionStatuses = [
  "INTAKE",
  "OFFER_SUBMITTED",
  "UNDER_CONTRACT",
  "DUE_DILIGENCE",
  "CLEAR_TO_CLOSE",
  "CLOSED",
  "CANCELLED"
] as const;
export type TransactionStatus = (typeof transactionStatuses)[number];
```

The `as const` array does double duty: it produces the union type on the next line and it feeds `z.enum(...)` in the validators (`src/lib/validation/transactionSchemas.ts:33`: `nextStatus: z.enum(transactionStatuses)`). Nothing mechanically ties the TS arrays to the Prisma enums; if someone adds a status to one and not the other, the type checker will not notice, because the repository passes values through `mapTransaction()` (`src/repositories/prisma/mappers.ts:168-196`), which types its input with the *domain* type (`status: Transaction["status"]`).

| Enum | Prisma lines | Domain lines | Values |
| --- | --- | --- | --- |
| `UserRole` | `schema.prisma:10-15` | `models.ts:8` | AGENT, BROKER, BUYER, SELLER |
| `ListingStatus` | `:17-22` | `models.ts:11` | DRAFT, ACTIVE, UNDER_CONTRACT, CLOSED |
| `TransactionStatus` | `:24-32` | `models.ts:14-22` | 7 values (above) |
| `OfferStatus` | `:34-39` | `models.ts:25` | SUBMITTED, ACCEPTED, REJECTED, WITHDRAWN |
| `ChecklistStatus` | `:41-45` | `models.ts:28` | PENDING, COMPLETED, WAIVED |
| `MilestoneStatus` | `:47-50` | `models.ts:31` | PENDING, COMPLETED |
| `MilestoneType` | `:52-59` | `models.ts:34-41` | 6 values |
| `DocumentStatus` | `:61-66` | `models.ts:44` | DRAFT, SENT_FOR_SIGNATURE, SIGNED, ARCHIVED |
| `DocumentVisibility` | `:68-72` | `models.ts:47` | INTERNAL_ONLY, TRANSACTION_PARTIES, ALL_PARTIES |

As of this pass the two sides match value-for-value (compared by reading both files).

## The two state machines

Only two of the seven status enums have a transition graph. The others (`ListingStatus`, `OfferStatus`, `ChecklistStatus`, `MilestoneStatus`) can be set to any member that passes `z.enum`, or are never changed at all.

Transaction graph - `src/lib/workflows/transactionWorkflow.ts:11-19`:

```ts
const allowedTransitions: Record<TransactionStatus, TransactionStatus[]> = {
  INTAKE: ["OFFER_SUBMITTED", "CANCELLED"],
  OFFER_SUBMITTED: ["UNDER_CONTRACT", "CANCELLED"],
  UNDER_CONTRACT: ["DUE_DILIGENCE", "CANCELLED"],
  DUE_DILIGENCE: ["CLEAR_TO_CLOSE", "CANCELLED"],
  CLEAR_TO_CLOSE: ["CLOSED", "CANCELLED"],
  CLOSED: [],
  CANCELLED: []
};
```

```mermaid
stateDiagram-v2
  [*] --> INTAKE
  INTAKE --> OFFER_SUBMITTED
  OFFER_SUBMITTED --> UNDER_CONTRACT
  UNDER_CONTRACT --> DUE_DILIGENCE
  DUE_DILIGENCE --> CLEAR_TO_CLOSE
  CLEAR_TO_CLOSE --> CLOSED
  INTAKE --> CANCELLED
  OFFER_SUBMITTED --> CANCELLED
  UNDER_CONTRACT --> CANCELLED
  DUE_DILIGENCE --> CANCELLED
  CLEAR_TO_CLOSE --> CANCELLED
```

Document graph - `src/lib/workflows/documentWorkflow.ts:11-16`: `DRAFT -> SENT_FOR_SIGNATURE | ARCHIVED`, `SENT_FOR_SIGNATURE -> SIGNED | ARCHIVED`, `SIGNED -> ARCHIVED`, `ARCHIVED -> (none)`.

Both `assert*Transition` functions start with the same early return (`transactionWorkflow.ts:22-24`, `documentWorkflow.ts:19-21`):

```ts
  if (current === next) {
    return;
  }
```

**Executed.** The graph code was sliced from the files by line range and run under `node --experimental-strip-types --test`. Passing assertions: `DUE_DILIGENCE -> CLEAR_TO_CLOSE` allowed; `DUE_DILIGENCE -> OFFER_SUBMITTED` throws with message `Cannot move transaction from DUE_DILIGENCE to OFFER_SUBMITTED`; `INTAKE -> CLOSED` throws (no skipping); `CLOSED -> CANCELLED` throws; the five-hop happy path `INTAKE ... CLOSED` is accepted step by step; no state lists `INTAKE` as a target; `DRAFT -> SIGNED` and `SIGNED -> DRAFT` throw; `SIGNED -> ARCHIVED` is allowed; and **`DUE_DILIGENCE -> DUE_DILIGENCE` and `CLOSED -> CLOSED` are accepted**.

### Finding - the same-status early return still produces an audit row

`TransactionService.updateStatus()` (`src/services/transaction-service.ts:84-97`) calls the assertion and then always writes and audits:

```ts
    assertValidTransactionTransition(aggregate.transaction.status, nextStatus);

    const transaction = await this.transactionRepository.updateTransactionStatus(transactionId, nextStatus);
    await this.transactionRepository.createAuditEvent(transactionId, session.user.id, "transaction.status_changed", {
      from: aggregate.transaction.status,
      to: nextStatus,
      note
    });
```

So a no-op request records `transaction.status_changed` with `from === to`. This is reachable from the UI with one click: the status picker defaults to `"DUE_DILIGENCE"` (`src/components/transactions/transaction-detail-client.tsx:18`) and the seeded deal is already in `DUE_DILIGENCE` (`prisma/seed.ts:45`), so pressing "Advance status" without touching the dropdown produces a misleading audit entry. `updateDocumentStatus()` has the same pattern (`src/services/document-service.ts:53-60`).

### Finding - `submitOffer()` bypasses the transaction graph

`transaction-service.ts:68-82` creates the offer and then sets the status directly:

```ts
    await this.transactionRepository.updateTransactionStatus(transactionId, "OFFER_SUBMITTED");
```

(line 76). There is no `assertValidTransactionTransition()` call on this path. The only guard is `requireOfferSubmitter()` (`:70`), which checks *who*, not *when*. Consequence: the assigned buyer can submit an offer on a deal that is `UNDER_CONTRACT`, `DUE_DILIGENCE`, `CLEAR_TO_CLOSE`, `CLOSED`, or `CANCELLED`, and the deal moves back to `OFFER_SUBMITTED` - every one of those moves is rejected by the graph when an operator tries it through `updateStatus()`. The UI does nothing to stop this: the "Submit offer" button is gated only on `isBuyer` (`transaction-detail-client.tsx:182`), not on status. *Verified by reading;* not run (the service imports guards, which import `errors.ts`, which needs a TS transform for parameter properties).

## Storage details that change behaviour

- **One transaction per listing.** `Transaction.listingId` is `@unique` (`schema.prisma:112`), and the schema's own note at `:135` says so. A second `POST /api/transactions` for the same listing fails at the database with a Prisma unique-constraint error, which `errorResponse()` maps to a generic `500` (`src/lib/http/responses.ts:40-48`), not a `409`.
- **Commission percentage is `Decimal(5, 2)`** (`schema.prisma:191`), while the validator allows any positive number up to 100 (`src/lib/validation/commissionSchemas.ts:12`). See `../learning/concepts-demonstrated.md` for the executed rounding check. The mapper converts the Prisma `Decimal` back with `toNumber()` (`mappers.ts:162`) and the replace path uses `Number(split.percentage)` (`prisma-transaction-repository.ts:225`) - two conversions for one field.
- **Money is two different units.** `Listing.listPrice` and `Offer.amount` are whole dollars (`Int`, formatted with `formatMoney`, `src/lib/utils.ts:8-14`), while `CommissionSplit.amountCents` is cents (`formatCents`, `utils.ts:16-18`). Mixing them is the classic 100x bug; the field names are the only guard.
- **`AuditLog.metadata` is `Json`** (`schema.prisma:203`). The mapper casts it (`mappers.ts:211`) without validation.
- **No cascade rules.** No relation in the schema declares `onDelete`, which is why `prisma/seed.ts:6-14` deletes children before parents in a fixed order.

## The seed, as data

`prisma/seed.ts` creates exactly one deal. Knowing it by heart makes every trace easier to follow:

| Record | Id | Notable values |
| --- | --- | --- |
| Users | `broker-1`, `agent-1`, `buyer-1`, `seller-1`, `buyer-2` | `buyer-2` has no deal - it exists to prove isolation |
| Listing | `listing-101` | `UNDER_CONTRACT`, agent `agent-1`, broker `broker-1` |
| Transaction | `txn-101` | `DUE_DILIGENCE` |
| Offer | `offer-101` | `ACCEPTED`, 1,225,000 |
| Checklist | `chk-101`, `chk-102` | `chk-101` is `visibleToSeller: false` (`seed.ts:68`) |
| Milestones | `mil-101` (COMPLETED), `mil-102` (PENDING) | |
| Documents | `doc-101` (SIGNED, ALL_PARTIES), `doc-102` (DRAFT, INTERNAL_ONLY) | |
| Splits | `split-101` 70% agent, `split-102` 30% broker | sums to 100 |
| Audit | `audit-101` | `transaction.created`, metadata `{ source: "seed" }` |

The test fixture `tests/fixtures/sample-data.ts` is a *different* deal with the same ids: one checklist item `chk-101` titled "Deposit earnest money", one milestone `mil-101` of type `APPRAISAL`, one document `doc-101` that is the INTERNAL_ONLY commission worksheet, and one split. Do not assume an id means the same record in tests and in the seed.

## Exercises (Goal + Check)

1. **Junior - Goal:** write down the shortest legal path from `INTAKE` to `CLOSED`. **Check:** 5 transitions, in the order of the happy path above; the harness asserts the same path.
2. **Junior - Goal:** name the two enums with transition rules and the five without. **Check:** rules exist only in `src/lib/workflows/` (2 files); `UserRole`, `ListingStatus`, `OfferStatus`, `ChecklistStatus`, `MilestoneStatus` have none.
3. **Mid - Goal:** make same-status requests a true no-op. **Check:** `updateStatus()` returns without calling `updateTransactionStatus` or `createAuditEvent` when `aggregate.transaction.status === nextStatus`; a fake-repository test that counts `createAuditEvent` calls sees zero.
4. **Mid - Goal:** route `submitOffer()` through the graph. **Check:** submitting an offer on the fixture deal (status `DUE_DILIGENCE`) rejects with `ConflictError`; on an `INTAKE` deal it succeeds.
5. **Senior - Goal:** remove the double enum definitions' drift risk. **Check:** a single source (for instance, deriving the TS arrays from `@prisma/client` enums, or a test that compares them) fails the build when one side gains a value.
6. **Senior - Goal:** decide whether listing status should follow the transaction (the seed sets `listing-101` to `UNDER_CONTRACT` by hand, `seed.ts:34`, but no code ever updates a listing's status after creation - `createListing()` hard-codes `ACTIVE` at `prisma-listing-repository.ts:51`). **Check:** a written rule plus the code location that would enforce it.
