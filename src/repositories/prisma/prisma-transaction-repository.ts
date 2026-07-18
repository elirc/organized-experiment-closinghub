/*
 * What this file does: Implements transaction aggregate queries and mutation operations with Prisma, including ownership scoping and audit logging.
 * What calls it: src/services/transaction-service.ts, src/services/document-service.ts, and src/jobs/signatureReminderJob.ts.
 * What it calls: src/lib/db.ts, src/repositories/prisma/mappers.ts, and Prisma transaction APIs for multi-step writes.
 * One thing a junior engineer would likely get wrong when writing something similar: Fetch a transaction by ID without also applying actor-specific visibility filters.
 */

import { randomUUID } from "node:crypto";

import type { Prisma } from "@prisma/client";

import type { User } from "@/domain/models";
import { prisma } from "@/lib/db";
import { mapDocument, mapMilestone, mapOffer, mapTransaction, mapTransactionAggregate } from "@/repositories/prisma/mappers";
import type {
  CreateDocumentInput,
  CreateOfferInput,
  CreateTransactionInput,
  ReplaceCommissionSplitsInput,
  TransactionRepository
} from "@/services/ports/transaction-repository";

const transactionInclude = {
  listing: true,
  buyer: true,
  seller: true,
  agent: true,
  broker: true,
  offers: {
    orderBy: {
      submittedAt: "desc" as const
    }
  },
  checklistItems: {
    orderBy: {
      title: "asc" as const
    }
  },
  milestones: {
    orderBy: {
      dueDate: "asc" as const
    }
  },
  documents: {
    orderBy: {
      createdAt: "desc" as const
    }
  },
  commissionSplits: true,
  auditLogs: {
    orderBy: {
      createdAt: "desc" as const
    }
  }
} satisfies Prisma.TransactionInclude;

function buildTransactionVisibilityWhere(user: User): Prisma.TransactionWhereInput {
  if (user.role === "BROKER") {
    return {};
  }

  if (user.role === "AGENT") {
    return { agentId: user.id };
  }

  if (user.role === "BUYER") {
    return { buyerId: user.id };
  }

  return { sellerId: user.id };
}

export class PrismaTransactionRepository implements TransactionRepository {
  async listVisibleAggregates(user: User) {
    const transactions = await prisma.transaction.findMany({
      where: buildTransactionVisibilityWhere(user),
      include: transactionInclude,
      orderBy: {
        updatedAt: "desc"
      }
    });

    return transactions.map(mapTransactionAggregate);
  }

  async findVisibleAggregateById(transactionId: string, user: User) {
    const transaction = await prisma.transaction.findFirst({
      where: {
        id: transactionId,
        ...buildTransactionVisibilityWhere(user)
      },
      include: transactionInclude
    });

    if (!transaction) {
      return null;
    }

    // ⚠️ SENIOR NOTE: The ID lookup must remain scoped by actor ownership; removing that spread would leak cross-party deals immediately.
    return mapTransactionAggregate(transaction);
  }

  async createTransaction(input: CreateTransactionInput) {
    const transaction = await prisma.transaction.create({
      data: {
        id: randomUUID(),
        listingId: input.listingId,
        buyerId: input.buyerId,
        sellerId: input.sellerId,
        agentId: input.agentId,
        brokerId: input.brokerId,
        status: "INTAKE",
        escrowCompany: input.escrowCompany,
        closingDate: input.closingDate ? new Date(input.closingDate) : null
      },
      include: transactionInclude
    });

    return mapTransactionAggregate(transaction);
  }

  async createOffer(transactionId: string, input: CreateOfferInput) {
    const offer = await prisma.offer.create({
      data: {
        id: randomUUID(),
        transactionId,
        amount: input.amount,
        financingType: input.financingType,
        expirationDate: new Date(input.expirationDate),
        status: "SUBMITTED",
        submittedById: input.submittedById
      }
    });

    return mapOffer(offer);
  }

  async updateTransactionStatus(transactionId: string, nextStatus: Parameters<typeof mapTransaction>[0]["status"]) {
    const transaction = await prisma.transaction.update({
      where: { id: transactionId },
      data: {
        status: nextStatus
      }
    });

    return mapTransaction(transaction);
  }

  async updateChecklistStatus(itemId: string, status: "PENDING" | "COMPLETED" | "WAIVED") {
    const item = await prisma.checklistItem.update({
      where: { id: itemId },
      data: { status }
    });

    return { id: item.id, status: item.status };
  }

  async updateMilestoneStatus(milestoneId: string, status: "PENDING" | "COMPLETED") {
    const milestone = await prisma.milestone.update({
      where: { id: milestoneId },
      data: {
        status,
        completedAt: status === "COMPLETED" ? new Date() : null
      }
    });

    return mapMilestone(milestone);
  }

  async createDocument(transactionId: string, input: CreateDocumentInput) {
    const document = await prisma.document.create({
      data: {
        id: randomUUID(),
        transactionId,
        title: input.title,
        kind: input.kind,
        visibility: input.visibility,
        status: "DRAFT",
        uploadedById: input.uploadedById
      }
    });

    return mapDocument(document);
  }

  async updateDocumentStatus(documentId: string, status: "DRAFT" | "SENT_FOR_SIGNATURE" | "SIGNED" | "ARCHIVED") {
    const document = await prisma.document.update({
      where: { id: documentId },
      data: { status }
    });

    return mapDocument(document);
  }

  async replaceCommissionSplits(transactionId: string, splits: ReplaceCommissionSplitsInput[]) {
    const result = await prisma.$transaction(async (tx) => {
      await tx.commissionSplit.deleteMany({
        where: {
          transactionId
        }
      });

      for (const split of splits) {
        await tx.commissionSplit.create({
          data: {
            id: randomUUID(),
            transactionId,
            recipientUserId: split.recipientUserId,
            percentage: split.percentage,
            amountCents: split.amountCents,
            roleLabel: split.roleLabel
          }
        });
      }

      return tx.commissionSplit.findMany({
        where: { transactionId }
      });
    });

    return result.map((split) => ({
      id: split.id,
      transactionId: split.transactionId,
      recipientUserId: split.recipientUserId,
      percentage: Number(split.percentage),
      amountCents: split.amountCents,
      roleLabel: split.roleLabel
    }));
  }

  async createAuditEvent(transactionId: string, actorId: string, action: string, metadata: Record<string, unknown>) {
    await prisma.auditLog.create({
      data: {
        id: randomUUID(),
        transactionId,
        actorId,
        action,
        metadata
      }
    });
  }

  async listPendingSignatureDocuments() {
    const documents = await prisma.document.findMany({
      where: {
        status: "SENT_FOR_SIGNATURE"
      },
      orderBy: {
        updatedAt: "asc"
      }
    });

    return documents.map(mapDocument);
  }
}
