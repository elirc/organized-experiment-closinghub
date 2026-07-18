/*
 * What this file does: Updates escrow and closing milestone completion state.
 * What calls it: Milestone controls on the transaction detail page.
 * What it calls: Milestone validation and src/services/transaction-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Mark milestones complete without verifying the actor is allowed to operate the deal.
 */

import { ok } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { updateMilestoneSchema } from "@/lib/validation/transactionSchemas";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const PATCH = withRoute<{ id: string; milestoneId: string }>(async ({ session, request }, params) => {
  const authenticated = requireAuthenticated(session);
  const body = updateMilestoneSchema.parse(await request.json());
  const services = createServices();
  const milestone = await services.transactionService.updateMilestoneStatus(
    authenticated,
    params.id,
    params.milestoneId,
    body.status
  );

  return ok({ milestone });
});
