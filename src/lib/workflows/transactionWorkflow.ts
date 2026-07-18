/*
 * What this file does: Owns the allowed transaction status transitions so state changes are explicit and testable.
 * What calls it: src/services/transaction-service.ts validates every workflow transition through this map.
 * What it calls: src/domain/models.ts for status types and src/lib/http/errors.ts for conflict failures.
 * One thing a junior engineer would likely get wrong when writing something similar: Let any status update succeed because "the UI won't send bad values."
 */

import type { TransactionStatus } from "@/domain/models";
import { ConflictError } from "@/lib/http/errors";

const allowedTransitions: Record<TransactionStatus, TransactionStatus[]> = {
  INTAKE: ["OFFER_SUBMITTED", "CANCELLED"],
  OFFER_SUBMITTED: ["UNDER_CONTRACT", "CANCELLED"],
  UNDER_CONTRACT: ["DUE_DILIGENCE", "CANCELLED"],
  DUE_DILIGENCE: ["CLEAR_TO_CLOSE", "CANCELLED"],
  CLEAR_TO_CLOSE: ["CLOSED", "CANCELLED"],
  CLOSED: [],
  CANCELLED: []
};

export function assertValidTransactionTransition(current: TransactionStatus, next: TransactionStatus) {
  if (current === next) {
    return;
  }

  const permitted = allowedTransitions[current];

  if (!permitted.includes(next)) {
    // ⚠️ SENIOR NOTE: Invalid workflow transitions become silent audit nightmares in transaction products because downstream milestones and notifications assume chronology.
    throw new ConflictError(`Cannot move transaction from ${current} to ${next}`);
  }
}
