/*
 * What this file does: Defines the listing request validation boundary so route handlers reject malformed input before business logic runs.
 * What calls it: src/app/api/listings/route.ts parses POST bodies with these schemas.
 * What it calls: Zod and src/domain/models.ts enum values.
 * One thing a junior engineer would likely get wrong when writing something similar: Validate field presence but not domain constraints like positive money amounts.
 */

import { z } from "zod";

export const createListingSchema = z.object({
  streetAddress: z.string().min(5),
  city: z.string().min(2),
  state: z.string().length(2),
  postalCode: z.string().min(5).max(10),
  listPrice: z.number().int().positive(),
  sellerName: z.string().min(2),
  brokerId: z.string().min(1)
});

// ⚠️ SENIOR NOTE: Validation should block structurally bad requests only; deeper business rules like who can use which broker belong in the service layer.
