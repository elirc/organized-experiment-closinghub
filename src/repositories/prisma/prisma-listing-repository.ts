/*
 * What this file does: Implements listing persistence and visibility scoping using Prisma queries.
 * What calls it: src/services/listing-service.ts constructs this repository through src/services/service-factory.ts.
 * What it calls: src/lib/db.ts for Prisma access and src/repositories/prisma/mappers.ts to decouple ORM rows from domain types.
 * One thing a junior engineer would likely get wrong when writing something similar: Use one broad query for every role instead of narrowing the WHERE clause per actor.
 */

import { randomUUID } from "node:crypto";

import type { User } from "@/domain/models";
import { prisma } from "@/lib/db";
import { mapListing } from "@/repositories/prisma/mappers";
import type { CreateListingInput, ListingRepository } from "@/services/ports/listing-repository";

function buildListingVisibilityWhere(user: User) {
  if (user.role === "BROKER") {
    return {};
  }

  if (user.role === "AGENT") {
    return { listingAgentId: user.id };
  }

  return { transaction: user.role === "BUYER" ? { buyerId: user.id } : { sellerId: user.id } };
}

export class PrismaListingRepository implements ListingRepository {
  async listVisibleListings(user: User) {
    const listings = await prisma.listing.findMany({
      where: buildListingVisibilityWhere(user),
      orderBy: {
        createdAt: "desc"
      }
    });

    return listings.map(mapListing);
  }

  async createListing(input: CreateListingInput) {
    const listing = await prisma.listing.create({
      data: {
        id: randomUUID(),
        streetAddress: input.streetAddress,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        listPrice: input.listPrice,
        sellerName: input.sellerName,
        brokerId: input.brokerId,
        listingAgentId: input.listingAgentId,
        status: "ACTIVE"
      }
    });

    // ⚠️ SENIOR NOTE: Newly created listings default to ACTIVE here; if draft approval becomes a requirement, this is the line that needs product review.
    return mapListing(listing);
  }
}
