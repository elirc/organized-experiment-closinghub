/*
 * What this file does: Validates document creation and e-sign status changes at the API boundary.
 * What calls it: Document route handlers in src/app/api/transactions/[id]/documents/... .
 * What it calls: Zod and shared domain enum values.
 * One thing a junior engineer would likely get wrong when writing something similar: Allow internal-only visibility to be passed around without deliberate review.
 */

import { z } from "zod";

import { documentStatuses, documentVisibilities } from "@/domain/models";

export const createDocumentSchema = z.object({
  title: z.string().min(3),
  kind: z.string().min(2),
  visibility: z.enum(documentVisibilities)
});

export const updateDocumentStatusSchema = z.object({
  status: z.enum(documentStatuses)
});

// ⚠️ SENIOR NOTE: Accepting a valid enum member is not enough; document lifecycle safety still depends on service-layer transition checks.
