import type { TransactionAggregate } from "@/domain/models";

export function createSampleAggregate(): TransactionAggregate {
  return {
    transaction: {
      id: "txn-101",
      listingId: "listing-101",
      buyerId: "buyer-1",
      sellerId: "seller-1",
      agentId: "agent-1",
      brokerId: "broker-1",
      status: "DUE_DILIGENCE",
      escrowCompany: "Summit Escrow",
      earnestMoneyDueAt: "2026-04-15T17:00:00.000Z",
      closingDate: "2026-05-02T17:00:00.000Z",
      createdAt: "2026-04-01T17:00:00.000Z",
      updatedAt: "2026-04-12T17:00:00.000Z"
    },
    listing: {
      id: "listing-101",
      streetAddress: "1047 Cypress Ave",
      city: "Pasadena",
      state: "CA",
      postalCode: "91103",
      listPrice: 1250000,
      status: "UNDER_CONTRACT",
      sellerName: "Sofia Seller",
      listingAgentId: "agent-1",
      brokerId: "broker-1",
      createdAt: "2026-04-01T17:00:00.000Z",
      updatedAt: "2026-04-12T17:00:00.000Z"
    },
    buyer: { id: "buyer-1", name: "Avery Buyer", email: "avery@closinghub.dev", role: "BUYER" },
    seller: { id: "seller-1", name: "Sofia Seller", email: "sofia@closinghub.dev", role: "SELLER" },
    agent: { id: "agent-1", name: "Marco Agent", email: "marco@closinghub.dev", role: "AGENT" },
    broker: { id: "broker-1", name: "Priya Broker", email: "priya@closinghub.dev", role: "BROKER" },
    offers: [],
    checklistItems: [
      {
        id: "chk-101",
        transactionId: "txn-101",
        title: "Deposit earnest money",
        category: "Escrow",
        status: "PENDING",
        visibleToBuyer: true,
        visibleToSeller: true
      }
    ],
    milestones: [
      {
        id: "mil-101",
        transactionId: "txn-101",
        type: "APPRAISAL",
        status: "PENDING",
        dueDate: "2026-04-18T17:00:00.000Z"
      }
    ],
    documents: [
      {
        id: "doc-101",
        transactionId: "txn-101",
        title: "Commission Worksheet",
        kind: "Finance",
        status: "DRAFT",
        visibility: "INTERNAL_ONLY",
        uploadedById: "broker-1",
        createdAt: "2026-04-11T17:00:00.000Z",
        updatedAt: "2026-04-12T17:00:00.000Z"
      }
    ],
    commissionSplits: [
      {
        id: "split-101",
        transactionId: "txn-101",
        recipientUserId: "agent-1",
        percentage: 70,
        amountCents: 2572500,
        roleLabel: "Listing Agent"
      }
    ],
    auditLogs: []
  };
}
