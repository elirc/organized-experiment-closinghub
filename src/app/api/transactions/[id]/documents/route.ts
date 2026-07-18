/*
 * What this file does: Adds a document to the transaction's document room with explicit visibility metadata.
 * What calls it: Document creation controls on the transaction detail page.
 * What it calls: Document validation and src/services/document-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Let buyers or sellers create internal-only documents because the field exists in the form.
 */

import { created } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { createDocumentSchema } from "@/lib/validation/documentSchemas";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const POST = withRoute<{ id: string }>(async ({ session, request }, params) => {
  const authenticated = requireAuthenticated(session);
  const body = createDocumentSchema.parse(await request.json());
  const services = createServices();
  const document = await services.documentService.createDocument(authenticated, params.id, body);

  return created({ document });
});
