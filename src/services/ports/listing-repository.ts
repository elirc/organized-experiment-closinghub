import type { Listing, User } from "@/domain/models";

export interface CreateListingInput {
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  listPrice: number;
  sellerName: string;
  brokerId: string;
  listingAgentId: string;
}

export interface ListingRepository {
  listVisibleListings(user: User): Promise<Listing[]>;
  createListing(input: CreateListingInput): Promise<Listing>;
}
