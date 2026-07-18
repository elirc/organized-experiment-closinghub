/*
 * What this file does: Creates new transactions from accepted deals.
 * What calls it: Future transaction intake forms and tests.
 * What it calls: Transaction validation, auth guards, and src/services/transaction-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Let any authenticated user open a transaction because they know the listing ID.
 */

import { createTransactionSchema } from "@/lib/validation/transactionSchemas";
import { created } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const POST = withRoute(async ({ session, request }) => {
  const authenticated = requireAuthenticated(session);
  const body = createTransactionSchema.parse(await request.json());
  const services = createServices();
  const transaction = await services.transactionService.createTransaction(authenticated, body);

  return created({ transaction });
});
