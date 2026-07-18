/*
 * What this file does: Owns transaction-level business rules including visibility, offer submission, workflow transitions, checklist updates, milestone updates, and commission changes.
 * What calls it: Transaction API route handlers and tests call these methods through src/services/service-factory.ts.
 * What it calls: Permission guards, workflow rules, and src/services/ports/transaction-repository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Mix projection logic, authorization, and persistence updates directly in API handlers until no single file owns the transaction rules.
 */

import type {
  AuthenticatedSession,
  ChecklistStatus,
  MilestoneStatus,
  TransactionAggregate,
  TransactionStatus
} from "@/domain/models";
import { ForbiddenError, NotFoundError } from "@/lib/http/errors";
import {
  requireCommissionManager,
  requireTransactionViewer,
  requireWorkflowManager,
  requireOfferSubmitter
} from "@/lib/permissions/guards";
import { assertValidTransactionTransition } from "@/lib/workflows/transactionWorkflow";
import type {
  CreateOfferInput,
  CreateTransactionInput,
  ReplaceCommissionSplitsInput,
  TransactionRepository
} from "@/services/ports/transaction-repository";

function sanitizeAggregateForViewer(session: AuthenticatedSession, aggregate: TransactionAggregate) {
  if (session.user.role === "BROKER" || session.user.role === "AGENT") {
    return aggregate;
  }

  return {
    ...aggregate,
    documents: aggregate.documents.filter((document) => document.visibility !== "INTERNAL_ONLY"),
    commissionSplits: aggregate.commissionSplits.filter((split) => split.recipientUserId === session.user.id),
    checklistItems: aggregate.checklistItems.filter((item) => {
      if (session.user.role === "BUYER") {
        return item.visibleToBuyer;
      }

      return item.visibleToSeller;
    }),
    auditLogs: []
  };
}

export class TransactionService {
  constructor(private readonly transactionRepository: TransactionRepository) {}

  async getTransactionDetail(session: AuthenticatedSession, transactionId: string) {
    const aggregate = await this.requireAggregate(transactionId, session);
    return sanitizeAggregateForViewer(session, aggregate);
  }

  async createTransaction(session: AuthenticatedSession, input: CreateTransactionInput) {
    if (session.user.role !== "BROKER" && session.user.id !== input.agentId) {
      throw new ForbiddenError("Only the assigned agent or a broker can open a transaction");
    }

    const transaction = await this.transactionRepository.createTransaction(input);
    await this.transactionRepository.createAuditEvent(transaction.transaction.id, session.user.id, "transaction.created", {});
    return transaction;
  }

  async submitOffer(session: AuthenticatedSession, transactionId: string, input: Omit<CreateOfferInput, "submittedById">) {
    const aggregate = await this.requireAggregate(transactionId, session);
    requireOfferSubmitter(session, aggregate);

    const offer = await this.transactionRepository.createOffer(transactionId, {
      ...input,
      submittedById: session.user.id
    });
    await this.transactionRepository.updateTransactionStatus(transactionId, "OFFER_SUBMITTED");
    await this.transactionRepository.createAuditEvent(transactionId, session.user.id, "offer.submitted", {
      amount: input.amount
    });

    return offer;
  }

  async updateStatus(session: AuthenticatedSession, transactionId: string, nextStatus: TransactionStatus, note?: string) {
    const aggregate = await this.requireAggregate(transactionId, session);
    requireWorkflowManager(session, aggregate);
    assertValidTransactionTransition(aggregate.transaction.status, nextStatus);

    const transaction = await this.transactionRepository.updateTransactionStatus(transactionId, nextStatus);
    await this.transactionRepository.createAuditEvent(transactionId, session.user.id, "transaction.status_changed", {
      from: aggregate.transaction.status,
      to: nextStatus,
      note
    });

    return transaction;
  }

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

  async updateMilestoneStatus(
    session: AuthenticatedSession,
    transactionId: string,
    milestoneId: string,
    status: MilestoneStatus
  ) {
    const aggregate = await this.requireAggregate(transactionId, session);
    requireWorkflowManager(session, aggregate);
    await this.transactionRepository.createAuditEvent(transactionId, session.user.id, "milestone.updated", {
      milestoneId,
      status
    });
    return this.transactionRepository.updateMilestoneStatus(milestoneId, status);
  }

  async replaceCommissionSplits(
    session: AuthenticatedSession,
    transactionId: string,
    splits: ReplaceCommissionSplitsInput[]
  ) {
    const aggregate = await this.requireAggregate(transactionId, session);
    requireCommissionManager(session, aggregate);
    const result = await this.transactionRepository.replaceCommissionSplits(transactionId, splits);

    // ⚠️ SENIOR NOTE: Commission rules often change late in deal cycles; the audit trail here is what lets finance reconstruct payout decisions later.
    await this.transactionRepository.createAuditEvent(transactionId, session.user.id, "commission.updated", {
      splitCount: splits.length
    });

    return result;
  }

  private async requireAggregate(transactionId: string, session: AuthenticatedSession) {
    const aggregate = await this.transactionRepository.findVisibleAggregateById(transactionId, session.user);

    if (!aggregate) {
      throw new NotFoundError("Transaction not found");
    }

    requireTransactionViewer(session, aggregate);
    return aggregate;
  }
}
