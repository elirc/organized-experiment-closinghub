/*
 * What this file does: Validates commission split updates and ensures the percentages form a coherent payout plan before the service layer persists them.
 * What calls it: src/app/api/transactions/[id]/commission-splits/route.ts.
 * What it calls: Zod only.
 * One thing a junior engineer would likely get wrong when writing something similar: Accept a list of splits without checking that the percentages sum to 100.
 */

import { z } from "zod";

export const commissionSplitInputSchema = z.object({
  recipientUserId: z.string().min(1),
  percentage: z.number().positive().max(100),
  amountCents: z.number().int().min(0),
  roleLabel: z.string().min(2)
});

export const updateCommissionSplitsSchema = z.object({
  splits: z
    .array(commissionSplitInputSchema)
    .min(1)
    .superRefine((splits, ctx) => {
      const total = splits.reduce((sum, split) => sum + split.percentage, 0);

      if (Math.round(total * 100) !== 10000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Commission percentages must add up to 100"
        });
      }
    })
});

// ⚠️ SENIOR NOTE: Aggregate math checks like the 100% total belong here because they are request-shape invariants, not UI conveniences.
