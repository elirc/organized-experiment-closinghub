import type {
  ChecklistStatus,
  CommissionSplit,
  DocumentRecord,
  DocumentStatus,
  DocumentVisibility,
  Milestone,
  MilestoneStatus,
  Offer,
  Transaction,
  TransactionAggregate,
  TransactionStatus,
  User
} from "@/domain/models";

export interface CreateTransactionInput {
  listingId: string;
  buyerId: string;
  sellerId: string;
  agentId: string;
  brokerId: string;
  escrowCompany?: string;
  closingDate?: string;
}

export interface CreateOfferInput {
  amount: number;
  financingType: string;
  expirationDate: string;
  submittedById: string;
}

export interface CreateDocumentInput {
  title: string;
  kind: string;
  visibility: DocumentVisibility;
  uploadedById: string;
}

export interface ReplaceCommissionSplitsInput {
  recipientUserId: string;
  percentage: number;
  amountCents: number;
  roleLabel: string;
}

export interface TransactionRepository {
  listVisibleAggregates(user: User): Promise<TransactionAggregate[]>;
  findVisibleAggregateById(transactionId: string, user: User): Promise<TransactionAggregate | null>;
  createTransaction(input: CreateTransactionInput): Promise<TransactionAggregate>;
  createOffer(transactionId: string, input: CreateOfferInput): Promise<Offer>;
  updateTransactionStatus(transactionId: string, nextStatus: TransactionStatus): Promise<Transaction>;
  updateChecklistStatus(itemId: string, status: ChecklistStatus): Promise<{ id: string; status: ChecklistStatus }>;
  updateMilestoneStatus(milestoneId: string, status: MilestoneStatus): Promise<Milestone>;
  createDocument(transactionId: string, input: CreateDocumentInput): Promise<DocumentRecord>;
  updateDocumentStatus(documentId: string, status: DocumentStatus): Promise<DocumentRecord>;
  replaceCommissionSplits(transactionId: string, splits: ReplaceCommissionSplitsInput[]): Promise<CommissionSplit[]>;
  createAuditEvent(transactionId: string, actorId: string, action: string, metadata: Record<string, unknown>): Promise<void>;
  listPendingSignatureDocuments(): Promise<DocumentRecord[]>;
}
