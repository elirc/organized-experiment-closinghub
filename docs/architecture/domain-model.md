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
