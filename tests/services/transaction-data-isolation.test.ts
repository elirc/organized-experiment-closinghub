import { describe, expect, test } from "vitest";

import { NotFoundError } from "@/lib/http/errors";
import { TransactionService } from "@/services/transaction-service";
import { FakeTransactionRepository } from "../fixtures/fake-transaction-repository";

describe("transaction data isolation", () => {
  test("does not return another buyer's transaction", async () => {
    // This matters because same-role users are still separate principals; buyer-versus-buyer isolation is the real leak boundary here.
    // A regression here would expose one customer's contract, milestones, and documents to a different customer with the same role.
    const service = new TransactionService(new FakeTransactionRepository());

    await expect(
      service.getTransactionDetail(
        {
          user: { id: "buyer-2", name: "Jordan Buyer", email: "jordan@closinghub.dev", role: "BUYER" }
        },
        "txn-101"
      )
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
