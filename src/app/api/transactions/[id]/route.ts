/*
 * What this file does: Returns a single transaction detail payload with persona-specific visibility already applied.
 * What calls it: src/hooks/use-transaction.ts from the transaction detail page.
 * What it calls: Auth guards and src/services/transaction-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Return the raw aggregate directly from the repository without filtering internal fields for buyers or sellers.
 */

import { ok } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const GET = withRoute<{ id: string }>(async ({ session }, params) => {
  const authenticated = requireAuthenticated(session);
  const services = createServices();
  const transaction = await services.transactionService.getTransactionDetail(authenticated, params.id);

  return ok({
    user: authenticated.user,
    transaction
  });
});
