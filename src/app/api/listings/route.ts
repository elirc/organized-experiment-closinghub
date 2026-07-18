/*
 * What this file does: Lists the current user's visible listings and lets agents or brokers create new listings.
 * What calls it: Dashboard-level listing views and future listing forms.
 * What it calls: Listing validation, auth guards, and src/services/listing-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Assume listing creation permissions are only a frontend concern.
 */

import { createListingSchema } from "@/lib/validation/listingSchemas";
import { created, ok } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const GET = withRoute(async ({ session }) => {
  const authenticated = requireAuthenticated(session);
  const services = createServices();
  const listings = await services.listingService.listVisibleListings(authenticated);

  return ok({ listings });
});

export const POST = withRoute(async ({ session, request }) => {
  const authenticated = requireAuthenticated(session);
  const body = createListingSchema.parse(await request.json());
  const services = createServices();
  const listing = await services.listingService.createListing(authenticated, body);

  return created({ listing });
});
