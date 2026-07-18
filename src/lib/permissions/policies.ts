/*
 * What this file does: Encodes the role and relationship-based visibility rules for listings, transactions, documents, and commissions.
 * What calls it: Guards, services, and UI helpers use these pure policy functions instead of scattering role checks.
 * What it calls: The shared domain models only.
 * One thing a junior engineer would likely get wrong when writing something similar: Check only the top-level role and forget the resource relationship, which leaks data between buyers or sellers.
 */

import type { DocumentRecord, TransactionAggregate, User } from "@/domain/models";

export function canViewTransaction(user: User, aggregate: TransactionAggregate) {
  if (user.role === "BROKER") {
    return true;
  }

  if (user.role === "AGENT") {
    return aggregate.transaction.agentId === user.id;
  }

  if (user.role === "BUYER") {
    return aggregate.transaction.buyerId === user.id;
  }

  return aggregate.transaction.sellerId === user.id;
}

// ⚠️ SENIOR NOTE: Authorization here depends on both persona and concrete relationship to the resource; broad role checks alone are not safe for shared-workspace products.

export function canManageListing(user: User) {
  return user.role === "AGENT" || user.role === "BROKER";
}

export function canSubmitOffer(user: User, aggregate: TransactionAggregate) {
  return user.role === "BUYER" && aggregate.transaction.buyerId === user.id;
}

export function canManageWorkflow(user: User, aggregate: TransactionAggregate) {
  if (user.role === "BROKER") {
    return true;
  }

  return user.role === "AGENT" && aggregate.transaction.agentId === user.id;
}

export function canManageCommissions(user: User, aggregate: TransactionAggregate) {
  if (user.role === "BROKER") {
    return true;
  }

  return user.role === "AGENT" && aggregate.transaction.agentId === user.id;
}

export function canViewCommission(user: User, aggregate: TransactionAggregate) {
  if (canManageCommissions(user, aggregate)) {
    return true;
  }

  return aggregate.commissionSplits.some((split) => split.recipientUserId === user.id);
}

export function canViewDocument(user: User, aggregate: TransactionAggregate, document: DocumentRecord) {
  if (document.visibility === "ALL_PARTIES") {
    return canViewTransaction(user, aggregate);
  }

  if (document.visibility === "TRANSACTION_PARTIES") {
    return (
      user.id === aggregate.transaction.buyerId ||
      user.id === aggregate.transaction.sellerId ||
      user.id === aggregate.transaction.agentId ||
      user.id === aggregate.transaction.brokerId
    );
  }

  return canManageWorkflow(user, aggregate);
}
