/*
 * What this file does: Turns pure policy results into explicit authorization guard functions that fail fast with HTTP-safe errors.
 * What calls it: Service methods and route handlers call these guards before mutating or returning sensitive data.
 * What it calls: src/lib/permissions/policies.ts and src/lib/http/errors.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Return filtered partial data silently instead of failing clearly when a user should not access a resource.
 */

import type { AuthenticatedSession, DocumentRecord, TransactionAggregate, UserRole } from "@/domain/models";
import { ForbiddenError, UnauthorizedError } from "@/lib/http/errors";
import {
  canManageCommissions,
  canManageListing,
  canManageWorkflow,
  canSubmitOffer,
  canViewCommission,
  canViewDocument,
  canViewTransaction
} from "@/lib/permissions/policies";

export function requireAuthenticated(session: AuthenticatedSession | null): AuthenticatedSession {
  if (!session) {
    throw new UnauthorizedError();
  }

  return session;
}

export function requireRole(session: AuthenticatedSession, allowedRoles: UserRole[]) {
  if (!allowedRoles.includes(session.user.role)) {
    throw new ForbiddenError();
  }
}

export function requireListingManager(session: AuthenticatedSession) {
  if (!canManageListing(session.user)) {
    throw new ForbiddenError("Only agents and brokers can manage listings");
  }
}

export function requireTransactionViewer(session: AuthenticatedSession, aggregate: TransactionAggregate) {
  if (!canViewTransaction(session.user, aggregate)) {
    // ⚠️ SENIOR NOTE: Relationship-based checks matter more than role names here; a buyer can only see their own transaction, not every buyer transaction.
    throw new ForbiddenError("You cannot access this transaction");
  }
}

export function requireOfferSubmitter(session: AuthenticatedSession, aggregate: TransactionAggregate) {
  if (!canSubmitOffer(session.user, aggregate)) {
    throw new ForbiddenError("Only the assigned buyer can submit an offer");
  }
}

export function requireWorkflowManager(session: AuthenticatedSession, aggregate: TransactionAggregate) {
  if (!canManageWorkflow(session.user, aggregate)) {
    throw new ForbiddenError("Only the assigned agent or broker can update workflow state");
  }
}

export function requireCommissionManager(session: AuthenticatedSession, aggregate: TransactionAggregate) {
  if (!canManageCommissions(session.user, aggregate)) {
    throw new ForbiddenError("Only the assigned agent or broker can manage commission splits");
  }
}

export function requireCommissionViewer(session: AuthenticatedSession, aggregate: TransactionAggregate) {
  if (!canViewCommission(session.user, aggregate)) {
    throw new ForbiddenError("You cannot view commissions for this transaction");
  }
}

export function requireDocumentViewer(
  session: AuthenticatedSession,
  aggregate: TransactionAggregate,
  document: DocumentRecord
) {
  if (!canViewDocument(session.user, aggregate, document)) {
    throw new ForbiddenError("You cannot view this document");
  }
}
