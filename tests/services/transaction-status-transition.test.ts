import { describe, expect, test } from "vitest";

import { ConflictError } from "@/lib/http/errors";
import { TransactionService } from "@/services/transaction-service";
import { FakeTransactionRepository } from "../fixtures/fake-transaction-repository";

describe("transaction status transitions", () => {
  test("rejects an invalid backwards transition", async () => {
    // This matters because milestone-driven products depend on transaction chronology for downstream compliance and notifications.
    // A regression here would let operators move a live deal into an impossible state while still returning 200s.
    const service = new TransactionService(new FakeTransactionRepository());

    await expect(
      service.updateStatus(
        {
          user: { id: "agent-1", name: "Marco Agent", email: "marco@closinghub.dev", role: "AGENT" }
        },
        "txn-101",
        "OFFER_SUBMITTED"
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
