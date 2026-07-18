import type {
  AuditEvent,
  ChecklistItem,
  CommissionSplit,
  DocumentRecord,
  Listing,
  Milestone,
  Offer,
  Transaction,
  TransactionAggregate,
  User
} from "@/domain/models";

function iso(value: Date | null | undefined) {
  return value?.toISOString() ?? null;
}

export function mapUser(record: {
  id: string;
  name: string;
  email: string;
  role: User["role"];
  brokerageName: string | null;
}): User {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    brokerageName: record.brokerageName
  };
}

export function mapListing(record: {
  id: string;
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  listPrice: number;
  status: Listing["status"];
  sellerName: string;
  listingAgentId: string;
  brokerId: string;
  createdAt: Date;
  updatedAt: Date;
}): Listing {
  return {
    id: record.id,
    streetAddress: record.streetAddress,
    city: record.city,
    state: record.state,
    postalCode: record.postalCode,
    listPrice: record.listPrice,
    status: record.status,
    sellerName: record.sellerName,
    listingAgentId: record.listingAgentId,
    brokerId: record.brokerId,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

export function mapOffer(record: {
  id: string;
  transactionId: string;
  amount: number;
  financingType: string;
  expirationDate: Date;
  status: Offer["status"];
  submittedById: string;
  submittedAt: Date;
}): Offer {
  return {
    id: record.id,
    transactionId: record.transactionId,
    amount: record.amount,
    financingType: record.financingType,
    expirationDate: record.expirationDate.toISOString(),
    status: record.status,
    submittedById: record.submittedById,
    submittedAt: record.submittedAt.toISOString()
  };
}

export function mapChecklistItem(record: {
  id: string;
  transactionId: string;
  title: string;
  category: string;
  dueDate: Date | null;
  status: ChecklistItem["status"];
  visibleToBuyer: boolean;
  visibleToSeller: boolean;
}): ChecklistItem {
  return {
    id: record.id,
    transactionId: record.transactionId,
    title: record.title,
    category: record.category,
    dueDate: iso(record.dueDate),
    status: record.status,
    visibleToBuyer: record.visibleToBuyer,
    visibleToSeller: record.visibleToSeller
  };
}

export function mapMilestone(record: {
  id: string;
  transactionId: string;
  type: Milestone["type"];
  dueDate: Date | null;
  completedAt: Date | null;
  status: Milestone["status"];
}): Milestone {
  return {
    id: record.id,
    transactionId: record.transactionId,
    type: record.type,
    dueDate: iso(record.dueDate),
    completedAt: iso(record.completedAt),
    status: record.status
  };
}

export function mapDocument(record: {
  id: string;
  transactionId: string;
  title: string;
  kind: string;
  status: DocumentRecord["status"];
  visibility: DocumentRecord["visibility"];
  uploadedById: string;
  createdAt: Date;
  updatedAt: Date;
}): DocumentRecord {
  return {
    id: record.id,
    transactionId: record.transactionId,
    title: record.title,
    kind: record.kind,
    status: record.status,
    visibility: record.visibility,
    uploadedById: record.uploadedById,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

export function mapCommissionSplit(record: {
  id: string;
  transactionId: string;
  recipientUserId: string;
  percentage: { toNumber(): number } | number;
  amountCents: number;
  roleLabel: string;
}): CommissionSplit {
  return {
    id: record.id,
    transactionId: record.transactionId,
    recipientUserId: record.recipientUserId,
    percentage: typeof record.percentage === "number" ? record.percentage : record.percentage.toNumber(),
    amountCents: record.amountCents,
    roleLabel: record.roleLabel
  };
}

export function mapTransaction(record: {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  agentId: string;
  brokerId: string;
  status: Transaction["status"];
  escrowCompany: string | null;
  earnestMoneyDueAt: Date | null;
  closingDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): Transaction {
  return {
    id: record.id,
    listingId: record.listingId,
    buyerId: record.buyerId,
    sellerId: record.sellerId,
    agentId: record.agentId,
    brokerId: record.brokerId,
    status: record.status,
    escrowCompany: record.escrowCompany,
    earnestMoneyDueAt: iso(record.earnestMoneyDueAt),
    closingDate: iso(record.closingDate),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

export function mapAuditEvent(record: {
  id: string;
  transactionId: string;
  actorId: string;
  action: string;
  metadata: unknown;
  createdAt: Date;
}): AuditEvent {
  return {
    id: record.id,
    transactionId: record.transactionId,
    actorId: record.actorId,
    action: record.action,
    metadata: (record.metadata as Record<string, unknown>) ?? {},
    createdAt: record.createdAt.toISOString()
  };
}

export function mapTransactionAggregate(record: {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  agentId: string;
  brokerId: string;
  status: Transaction["status"];
  escrowCompany: string | null;
  earnestMoneyDueAt: Date | null;
  closingDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
  listing: Parameters<typeof mapListing>[0];
  buyer: Parameters<typeof mapUser>[0];
  seller: Parameters<typeof mapUser>[0];
  agent: Parameters<typeof mapUser>[0];
  broker: Parameters<typeof mapUser>[0];
  offers: Parameters<typeof mapOffer>[0][];
  checklistItems: Parameters<typeof mapChecklistItem>[0][];
  milestones: Parameters<typeof mapMilestone>[0][];
  documents: Parameters<typeof mapDocument>[0][];
  commissionSplits: Parameters<typeof mapCommissionSplit>[0][];
  auditLogs: Parameters<typeof mapAuditEvent>[0][];
}): TransactionAggregate {
  return {
    transaction: mapTransaction(record),
    listing: mapListing(record.listing),
    buyer: mapUser(record.buyer),
    seller: mapUser(record.seller),
    agent: mapUser(record.agent),
    broker: mapUser(record.broker),
    offers: record.offers.map(mapOffer),
    checklistItems: record.checklistItems.map(mapChecklistItem),
    milestones: record.milestones.map(mapMilestone),
    documents: record.documents.map(mapDocument),
    commissionSplits: record.commissionSplits.map(mapCommissionSplit),
    auditLogs: record.auditLogs.map(mapAuditEvent)
  };
}
