import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.commissionSplit.deleteMany();
  await prisma.document.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.checklistItem.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.user.deleteMany();

  await prisma.user.createMany({
    data: [
      { id: "broker-1", name: "Priya Broker", email: "priya@closinghub.dev", role: "BROKER", brokerageName: "Northline Realty" },
      { id: "agent-1", name: "Marco Agent", email: "marco@closinghub.dev", role: "AGENT", brokerageName: "Northline Realty" },
      { id: "buyer-1", name: "Avery Buyer", email: "avery@closinghub.dev", role: "BUYER" },
      { id: "seller-1", name: "Sofia Seller", email: "sofia@closinghub.dev", role: "SELLER" },
      { id: "buyer-2", name: "Jordan Buyer", email: "jordan@closinghub.dev", role: "BUYER" }
    ]
  });

  await prisma.listing.create({
    data: {
      id: "listing-101",
      streetAddress: "1047 Cypress Ave",
      city: "Pasadena",
      state: "CA",
      postalCode: "91103",
      listPrice: 1250000,
      status: "UNDER_CONTRACT",
      listingAgentId: "agent-1",
      brokerId: "broker-1",
      sellerName: "Sofia Seller",
      transaction: {
        create: {
          id: "txn-101",
          buyerId: "buyer-1",
          sellerId: "seller-1",
          agentId: "agent-1",
          brokerId: "broker-1",
          status: "DUE_DILIGENCE",
          escrowCompany: "Summit Escrow",
          earnestMoneyDueAt: new Date("2026-04-15T17:00:00.000Z"),
          closingDate: new Date("2026-05-02T17:00:00.000Z"),
          offers: {
            create: {
              id: "offer-101",
              amount: 1225000,
              financingType: "Conventional",
              expirationDate: new Date("2026-04-14T17:00:00.000Z"),
              status: "ACCEPTED",
              submittedById: "buyer-1"
            }
          },
          checklistItems: {
            createMany: {
              data: [
                {
                  id: "chk-101",
                  title: "Schedule inspection",
                  category: "Due diligence",
                  status: "COMPLETED",
                  visibleToBuyer: true,
                  visibleToSeller: false
                },
                {
                  id: "chk-102",
                  title: "Deposit earnest money",
                  category: "Escrow",
                  status: "PENDING",
                  visibleToBuyer: true,
                  visibleToSeller: true
                }
              ]
            }
          },
          milestones: {
            createMany: {
              data: [
                {
                  id: "mil-101",
                  type: "ESCROW_OPENED",
                  status: "COMPLETED",
                  completedAt: new Date("2026-04-10T17:00:00.000Z")
                },
                {
                  id: "mil-102",
                  type: "APPRAISAL",
                  status: "PENDING",
                  dueDate: new Date("2026-04-18T17:00:00.000Z")
                }
              ]
            }
          },
          documents: {
            createMany: {
              data: [
                {
                  id: "doc-101",
                  title: "Residential Purchase Agreement",
                  kind: "Contract",
                  status: "SIGNED",
                  visibility: "ALL_PARTIES",
                  uploadedById: "agent-1"
                },
                {
                  id: "doc-102",
                  title: "Commission Worksheet",
                  kind: "Finance",
                  status: "DRAFT",
                  visibility: "INTERNAL_ONLY",
                  uploadedById: "broker-1"
                }
              ]
            }
          },
          commissionSplits: {
            createMany: {
              data: [
                {
                  id: "split-101",
                  recipientUserId: "agent-1",
                  percentage: 70,
                  amountCents: 2572500,
                  roleLabel: "Listing Agent"
                },
                {
                  id: "split-102",
                  recipientUserId: "broker-1",
                  percentage: 30,
                  amountCents: 1102500,
                  roleLabel: "Broker"
                }
              ]
            }
          },
          auditLogs: {
            create: {
              id: "audit-101",
              actorId: "agent-1",
              action: "transaction.created",
              metadata: {
                source: "seed"
              }
            }
          }
        }
      }
    }
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
