/*
 * What this file does: Applies transaction workflow transitions with explicit validation and audit logging.
 * What calls it: src/hooks/use-transaction-actions.ts from workflow controls on the transaction page.
 * What it calls: src/lib/validation/transactionSchemas.ts and src/services/transaction-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Update the status directly in the database without checking allowed transitions.
 */

import { ok } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { updateTransactionStatusSchema } from "@/lib/validation/transactionSchemas";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const PATCH = withRoute<{ id: string }>(async ({ session, request }, params) => {
  const authenticated = requireAuthenticated(session);
  const body = updateTransactionStatusSchema.parse(await request.json());
  const services = createServices();
  const transaction = await services.transactionService.updateStatus(
    authenticated,
    params.id,
    body.nextStatus,
    body.note
  );

  return ok({ transaction });
});
