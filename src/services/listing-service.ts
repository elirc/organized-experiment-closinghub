/*
 * What this file does: Owns listing use cases and keeps role checks out of route handlers and React components.
 * What calls it: src/app/api/listings/route.ts and src/services/dashboard-service.ts through the service factory.
 * What it calls: src/lib/permissions/guards.ts and src/services/ports/listing-repository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Let the UI decide who can create listings instead of enforcing it server-side here.
 */

import type { AuthenticatedSession } from "@/domain/models";
import { requireListingManager } from "@/lib/permissions/guards";
import type { CreateListingInput, ListingRepository } from "@/services/ports/listing-repository";

export class ListingService {
  constructor(private readonly listingRepository: ListingRepository) {}

  async listVisibleListings(session: AuthenticatedSession) {
    return this.listingRepository.listVisibleListings(session.user);
  }

  async createListing(session: AuthenticatedSession, input: Omit<CreateListingInput, "listingAgentId">) {
    requireListingManager(session);

    // ⚠️ SENIOR NOTE: The server, not the client, chooses the listingAgentId here so callers cannot forge ownership in the request body.
    return this.listingRepository.createListing({
      ...input,
      listingAgentId: session.user.id
    });
  }
}
