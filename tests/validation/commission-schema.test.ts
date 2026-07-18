import { describe, expect, test } from "vitest";

import { updateCommissionSplitsSchema } from "@/lib/validation/commissionSchemas";

describe("commission split validation", () => {
  test("rejects splits that do not sum to one hundred percent", () => {
    // This matters because commission updates are multi-row financial changes and partial math errors quietly create payout disputes.
    // A regression here would let the API persist internally inconsistent commission plans.
    const result = updateCommissionSplitsSchema.safeParse({
      splits: [
        {
          recipientUserId: "agent-1",
          percentage: 60,
          amountCents: 2572500,
          roleLabel: "Listing Agent"
        },
        {
          recipientUserId: "broker-1",
          percentage: 30,
          amountCents: 1102500,
          roleLabel: "Broker"
        }
      ]
    });

    expect(result.success).toBe(false);
  });
});
