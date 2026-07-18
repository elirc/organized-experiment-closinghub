/*
 * What this file does: Updates a checklist item's status inside the transaction workflow.
 * What calls it: Checklist controls on the transaction detail page.
 * What it calls: Checklist validation and src/services/transaction-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Trust the UI to only send checklist items that belong to the requested transaction.
 */

import { ok } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { updateChecklistItemSchema } from "@/lib/validation/transactionSchemas";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const PATCH = withRoute<{ id: string; itemId: string }>(async ({ session, request }, params) => {
  const authenticated = requireAuthenticated(session);
  const body = updateChecklistItemSchema.parse(await request.json());
  const services = createServices();
  const item = await services.transactionService.updateChecklistStatus(
    authenticated,
    params.id,
    params.itemId,
    body.status
  );

  return ok({ item });
});
