/*
 * What this file does: Owns document creation and e-sign workflow rules, including visibility and lifecycle transitions.
 * What calls it: Document API route handlers call these methods through the service factory.
 * What it calls: Permission guards, document workflow rules, and src/services/ports/transaction-repository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Treat documents as generic file uploads and ignore the workflow and visibility policy tied to each transaction.
 */

import type { AuthenticatedSession, DocumentStatus } from "@/domain/models";
import { NotFoundError } from "@/lib/http/errors";
import { requireDocumentViewer, requireTransactionViewer, requireWorkflowManager } from "@/lib/permissions/guards";
import { assertValidDocumentTransition } from "@/lib/workflows/documentWorkflow";
import type { CreateDocumentInput, TransactionRepository } from "@/services/ports/transaction-repository";

export class DocumentService {
  constructor(private readonly transactionRepository: TransactionRepository) {}

  async createDocument(
    session: AuthenticatedSession,
    transactionId: string,
    input: Omit<CreateDocumentInput, "uploadedById">
  ) {
    const aggregate = await this.requireAggregate(transactionId, session);
    requireWorkflowManager(session, aggregate);

    const document = await this.transactionRepository.createDocument(transactionId, {
      ...input,
      uploadedById: session.user.id
    });
    await this.transactionRepository.createAuditEvent(transactionId, session.user.id, "document.created", {
      documentId: document.id,
      visibility: document.visibility
    });

    return document;
  }

  async updateDocumentStatus(
    session: AuthenticatedSession,
    transactionId: string,
    documentId: string,
    nextStatus: DocumentStatus
  ) {
    const aggregate = await this.requireAggregate(transactionId, session);
    const document = aggregate.documents.find((entry) => entry.id === documentId);

    if (!document) {
      throw new NotFoundError("Document not found");
    }

    requireDocumentViewer(session, aggregate, document);
    requireWorkflowManager(session, aggregate);
    // ⚠️ SENIOR NOTE: "Can view" and "can move state" are separate checks; collapsing them would let customers influence internal document workflow.
    assertValidDocumentTransition(document.status, nextStatus);

    const updated = await this.transactionRepository.updateDocumentStatus(documentId, nextStatus);
    await this.transactionRepository.createAuditEvent(transactionId, session.user.id, "document.status_changed", {
      documentId,
      from: document.status,
      to: nextStatus
    });

    return updated;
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
