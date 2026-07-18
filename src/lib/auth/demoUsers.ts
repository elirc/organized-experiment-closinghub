/*
 * What this file does: Centralizes the demo personas used by the mock session flow and seeded data.
 * What calls it: Session resolution, persona switcher UI, tests, and docs reference these stable IDs.
 * What it calls: The domain model constants from src/domain/models.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Scatter hard-coded user IDs across routes and components until permission tests become brittle.
 */

import type { User } from "@/domain/models";

export const demoUsers: User[] = [
  { id: "broker-1", name: "Priya Broker", email: "priya@closinghub.dev", role: "BROKER", brokerageName: "Northline Realty" },
  { id: "agent-1", name: "Marco Agent", email: "marco@closinghub.dev", role: "AGENT", brokerageName: "Northline Realty" },
  { id: "buyer-1", name: "Avery Buyer", email: "avery@closinghub.dev", role: "BUYER" },
  { id: "seller-1", name: "Sofia Seller", email: "sofia@closinghub.dev", role: "SELLER" },
  { id: "buyer-2", name: "Jordan Buyer", email: "jordan@closinghub.dev", role: "BUYER" }
];

export function findDemoUser(userId: string | undefined): User | null {
  if (!userId) {
    return null;
  }

  return demoUsers.find((user) => user.id === userId) ?? null;
}
