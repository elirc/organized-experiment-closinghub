/*
 * What this file does: Lets the assigned buyer submit an offer into the transaction workflow.
 * What calls it: Transaction detail offer form.
 * What it calls: Offer validation and src/services/transaction-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Check only that the user is a buyer, not that they are the buyer assigned to this specific deal.
 */

import { created } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { submitOfferSchema } from "@/lib/validation/transactionSchemas";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const POST = withRoute<{ id: string }>(async ({ session, request }, params) => {
  const authenticated = requireAuthenticated(session);
  const body = submitOfferSchema.parse(await request.json());
  const services = createServices();
  const offer = await services.transactionService.submitOffer(authenticated, params.id, body);

  return created({ offer });
});
