/*
 * What this file does: Moves a document through draft, sent-for-signature, signed, and archived states.
 * What calls it: Document action controls on the transaction detail page.
 * What it calls: Document status validation and src/services/document-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Allow a signed document to jump backward to draft without an explicit business rule.
 */

import { ok } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { updateDocumentStatusSchema } from "@/lib/validation/documentSchemas";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const PATCH = withRoute<{ id: string; documentId: string }>(async ({ session, request }, params) => {
  const authenticated = requireAuthenticated(session);
  const body = updateDocumentStatusSchema.parse(await request.json());
  const services = createServices();
  const document = await services.documentService.updateDocumentStatus(
    authenticated,
    params.id,
    params.documentId,
    body.status
  );

  return ok({ document });
});
