/*
 * What this file does: Replaces the transaction's commission split plan behind an agent-or-broker guard.
 * What calls it: Commission management controls on the transaction detail page.
 * What it calls: Commission validation and src/services/transaction-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Update one split row at a time and leave the deal in an inconsistent payout state if a later write fails.
 */

import { ok } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { updateCommissionSplitsSchema } from "@/lib/validation/commissionSchemas";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const PUT = withRoute<{ id: string }>(async ({ session, request }, params) => {
  const authenticated = requireAuthenticated(session);
  const body = updateCommissionSplitsSchema.parse(await request.json());
  const services = createServices();
  const splits = await services.transactionService.replaceCommissionSplits(authenticated, params.id, body.splits);

  return ok({ splits });
});
