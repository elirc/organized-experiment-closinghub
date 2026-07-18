import type { User } from "@/domain/models";
import type {
  CreateDocumentInput,
  CreateOfferInput,
  CreateTransactionInput,
  ReplaceCommissionSplitsInput,
  TransactionRepository
} from "@/services/ports/transaction-repository";
import { createSampleAggregate } from "./sample-data";

export class FakeTransactionRepository implements TransactionRepository {
  constructor(private readonly aggregate = createSampleAggregate()) {}

  async listVisibleAggregates(user: User) {
    const item = await this.findVisibleAggregateById(this.aggregate.transaction.id, user);
    return item ? [item] : [];
  }

  async findVisibleAggregateById(transactionId: string, user: User) {
    if (transactionId !== this.aggregate.transaction.id) {
      return null;
    }

    if (user.role === "BROKER") {
      return this.aggregate;
    }

    if (user.role === "AGENT" && this.aggregate.transaction.agentId === user.id) {
      return this.aggregate;
    }

    if (user.role === "BUYER" && this.aggregate.transaction.buyerId === user.id) {
      return this.aggregate;
    }

    if (user.role === "SELLER" && this.aggregate.transaction.sellerId === user.id) {
      return this.aggregate;
    }

    return null;
  }

  async createTransaction(_input: CreateTransactionInput) {
    return this.aggregate;
  }

  async createOffer(_transactionId: string, _input: CreateOfferInput) {
    return {
      id: "offer-new",
      transactionId: this.aggregate.transaction.id,
      amount: 1200000,
      financingType: "Conventional",
      expirationDate: "2026-04-20T17:00:00.000Z",
      status: "SUBMITTED",
      submittedById: "buyer-1",
      submittedAt: "2026-04-12T17:00:00.000Z"
    };
  }

  async updateTransactionStatus(transactionId: string, nextStatus: typeof this.aggregate.transaction.status) {
    return {
      ...this.aggregate.transaction,
      id: transactionId,
      status: nextStatus
    };
  }

  async updateChecklistStatus(itemId: string, status: "PENDING" | "COMPLETED" | "WAIVED") {
    return { id: itemId, status };
  }

  async updateMilestoneStatus(milestoneId: string, status: "PENDING" | "COMPLETED") {
    return {
      ...this.aggregate.milestones[0],
      id: milestoneId,
      status
    };
  }

  async createDocument(_transactionId: string, input: CreateDocumentInput) {
    return {
      id: "doc-new",
      transactionId: this.aggregate.transaction.id,
      title: input.title,
      kind: input.kind,
      status: "DRAFT" as const,
      visibility: input.visibility,
      uploadedById: input.uploadedById,
      createdAt: "2026-04-12T17:00:00.000Z",
      updatedAt: "2026-04-12T17:00:00.000Z"
    };
  }

  async updateDocumentStatus(documentId: string, status: "DRAFT" | "SENT_FOR_SIGNATURE" | "SIGNED" | "ARCHIVED") {
    return {
      ...this.aggregate.documents[0],
      id: documentId,
      status
    };
  }

  async replaceCommissionSplits(_transactionId: string, splits: ReplaceCommissionSplitsInput[]) {
    return splits.map((split, index) => ({
      id: `split-${index}`,
      transactionId: this.aggregate.transaction.id,
      ...split
    }));
  }

  async createAuditEvent() {}

  async listPendingSignatureDocuments() {
    return [];
  }
}
