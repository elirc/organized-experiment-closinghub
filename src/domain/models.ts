/*
 * What this file does: Defines the core domain types that the service layer and UI share without depending on Prisma-generated types.
 * What calls it: Validation schemas, services, repositories, hooks, and UI components import these enums and interfaces.
 * What it calls: Nothing; this is a leaf domain module.
 * One thing a junior engineer would likely get wrong when writing something similar: Tie every service directly to ORM models, which makes tests and future persistence changes painful.
 */

export const userRoles = ["AGENT", "BROKER", "BUYER", "SELLER"] as const;
export type UserRole = (typeof userRoles)[number];

export const listingStatuses = ["DRAFT", "ACTIVE", "UNDER_CONTRACT", "CLOSED"] as const;
export type ListingStatus = (typeof listingStatuses)[number];

export const transactionStatuses = [
  "INTAKE",
  "OFFER_SUBMITTED",
  "UNDER_CONTRACT",
  "DUE_DILIGENCE",
  "CLEAR_TO_CLOSE",
  "CLOSED",
  "CANCELLED"
] as const;
export type TransactionStatus = (typeof transactionStatuses)[number];

export const offerStatuses = ["SUBMITTED", "ACCEPTED", "REJECTED", "WITHDRAWN"] as const;
export type OfferStatus = (typeof offerStatuses)[number];

export const checklistStatuses = ["PENDING", "COMPLETED", "WAIVED"] as const;
export type ChecklistStatus = (typeof checklistStatuses)[number];

export const milestoneStatuses = ["PENDING", "COMPLETED"] as const;
export type MilestoneStatus = (typeof milestoneStatuses)[number];

export const milestoneTypes = [
  "ESCROW_OPENED",
  "INSPECTION",
  "APPRAISAL",
  "LOAN_APPROVAL",
  "CLEAR_TO_CLOSE",
  "FUNDING"
] as const;
export type MilestoneType = (typeof milestoneTypes)[number];

export const documentStatuses = ["DRAFT", "SENT_FOR_SIGNATURE", "SIGNED", "ARCHIVED"] as const;
export type DocumentStatus = (typeof documentStatuses)[number];

export const documentVisibilities = ["INTERNAL_ONLY", "TRANSACTION_PARTIES", "ALL_PARTIES"] as const;
export type DocumentVisibility = (typeof documentVisibilities)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  brokerageName?: string | null;
}

export interface Listing {
  id: string;
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  listPrice: number;
  status: ListingStatus;
  sellerName: string;
  listingAgentId: string;
  brokerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Offer {
  id: string;
  transactionId: string;
  amount: number;
  financingType: string;
  expirationDate: string;
  status: OfferStatus;
  submittedById: string;
  submittedAt: string;
}

export interface ChecklistItem {
  id: string;
  transactionId: string;
  title: string;
  category: string;
  dueDate?: string | null;
  status: ChecklistStatus;
  visibleToBuyer: boolean;
  visibleToSeller: boolean;
}

export interface Milestone {
  id: string;
  transactionId: string;
  type: MilestoneType;
  dueDate?: string | null;
  completedAt?: string | null;
  status: MilestoneStatus;
}

export interface DocumentRecord {
  id: string;
  transactionId: string;
  title: string;
  kind: string;
  status: DocumentStatus;
  visibility: DocumentVisibility;
  uploadedById: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionSplit {
  id: string;
  transactionId: string;
  recipientUserId: string;
  percentage: number;
  amountCents: number;
  roleLabel: string;
}

export interface AuditEvent {
  id: string;
  transactionId: string;
  actorId: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Transaction {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  agentId: string;
  brokerId: string;
  status: TransactionStatus;
  escrowCompany?: string | null;
  earnestMoneyDueAt?: string | null;
  closingDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionAggregate {
  transaction: Transaction;
  listing: Listing;
  buyer: User;
  seller: User;
  agent: User;
  broker: User;
  offers: Offer[];
  checklistItems: ChecklistItem[];
  milestones: Milestone[];
  documents: DocumentRecord[];
  commissionSplits: CommissionSplit[];
  auditLogs: AuditEvent[];
}

// ⚠️ SENIOR NOTE: Aggregates should expose the deal shape the product needs, but they should not become a dumping ground for every related table or route payloads become unstable.

export interface DashboardSummary {
  counts: {
    activeListings: number;
    openTransactions: number;
    pendingDocuments: number;
    pendingMilestones: number;
  };
  listings: Listing[];
  transactions: TransactionAggregate[];
}

export interface AuthenticatedSession {
  user: User;
}
