/*
 * What this file does: Validates transaction creation, offer submission, status transitions, checklist updates, and milestone updates.
 * What calls it: Transaction API route handlers parse request bodies here before calling services.
 * What it calls: Zod and src/domain/models.ts enums.
 * One thing a junior engineer would likely get wrong when writing something similar: Treat status strings as free text and hope the service layer cleans it up later.
 */

import { z } from "zod";

import {
  checklistStatuses,
  milestoneStatuses,
  transactionStatuses
} from "@/domain/models";

export const createTransactionSchema = z.object({
  listingId: z.string().min(1),
  buyerId: z.string().min(1),
  sellerId: z.string().min(1),
  agentId: z.string().min(1),
  brokerId: z.string().min(1),
  escrowCompany: z.string().min(2).optional(),
  closingDate: z.string().datetime().optional()
});

export const submitOfferSchema = z.object({
  amount: z.number().int().positive(),
  financingType: z.string().min(2),
  expirationDate: z.string().datetime()
});

export const updateTransactionStatusSchema = z.object({
  nextStatus: z.enum(transactionStatuses),
  note: z.string().max(200).optional()
});

export const updateChecklistItemSchema = z.object({
  status: z.enum(checklistStatuses)
});

export const updateMilestoneSchema = z.object({
  status: z.enum(milestoneStatuses)
});

// ⚠️ SENIOR NOTE: Enums at the validation boundary stop garbage values, but they do not replace workflow validation about whether a transition is allowed from the current state.
