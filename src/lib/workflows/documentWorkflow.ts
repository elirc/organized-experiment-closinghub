/*
 * What this file does: Encodes the allowed e-sign document lifecycle so send/sign/archive actions cannot skip required intermediate states.
 * What calls it: src/services/document-service.ts.
 * What it calls: src/lib/http/errors.ts for conflict failures.
 * One thing a junior engineer would likely get wrong when writing something similar: Allow a draft document to become signed directly without ever being sent for signature.
 */

import type { DocumentStatus } from "@/domain/models";
import { ConflictError } from "@/lib/http/errors";

const allowedTransitions: Record<DocumentStatus, DocumentStatus[]> = {
  DRAFT: ["SENT_FOR_SIGNATURE", "ARCHIVED"],
  SENT_FOR_SIGNATURE: ["SIGNED", "ARCHIVED"],
  SIGNED: ["ARCHIVED"],
  ARCHIVED: []
};

export function assertValidDocumentTransition(current: DocumentStatus, next: DocumentStatus) {
  if (current === next) {
    return;
  }

  const permitted = allowedTransitions[current];

  if (!permitted.includes(next)) {
    throw new ConflictError(`Cannot move document from ${current} to ${next}`);
  }
}

// ⚠️ SENIOR NOTE: Document state machines often look smaller than they are; once countersigning or rejection flows arrive, this map becomes a high-risk change surface.
