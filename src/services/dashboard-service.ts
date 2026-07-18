/*
 * What this file does: Builds the persona-scoped dashboard payload that combines listing, transaction, and operational counts.
 * What calls it: src/app/api/dashboard/route.ts.
 * What it calls: src/services/ports/listing-repository.ts and src/services/ports/transaction-repository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Query the dashboard from the UI with multiple unrelated calls and rebuild the same visibility logic client-side.
 */

import type { AuthenticatedSession, DashboardSummary, TransactionAggregate } from "@/domain/models";
import type { ListingRepository } from "@/services/ports/listing-repository";
import type { TransactionRepository } from "@/services/ports/transaction-repository";

function filterTransactionForDashboard(session: AuthenticatedSession, aggregate: TransactionAggregate) {
  if (session.user.role === "BROKER" || session.user.role === "AGENT") {
    return aggregate;
  }

  // ⚠️ SENIOR NOTE: Summary endpoints still leak data if they reuse raw aggregates without persona-aware filtering.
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

export class DashboardService {
  constructor(
    private readonly listingRepository: ListingRepository,
    private readonly transactionRepository: TransactionRepository
  ) {}

  async getDashboard(session: AuthenticatedSession): Promise<DashboardSummary> {
    const [listings, transactions] = await Promise.all([
      this.listingRepository.listVisibleListings(session.user),
      this.transactionRepository.listVisibleAggregates(session.user)
    ]);

    const visibleTransactions = transactions.map((aggregate) => filterTransactionForDashboard(session, aggregate));

    return {
      counts: {
        activeListings: listings.filter((listing) => listing.status !== "CLOSED").length,
        openTransactions: visibleTransactions.filter((aggregate) =>
          !["CLOSED", "CANCELLED"].includes(aggregate.transaction.status)
        ).length,
        pendingDocuments: visibleTransactions.reduce(
          (total, aggregate) => total + aggregate.documents.filter((document) => document.status !== "SIGNED").length,
          0
        ),
        pendingMilestones: visibleTransactions.reduce(
          (total, aggregate) => total + aggregate.milestones.filter((milestone) => milestone.status === "PENDING").length,
          0
        )
      },
      listings,
      transactions: visibleTransactions
    };
  }
}
