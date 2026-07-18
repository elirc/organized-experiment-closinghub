/*
 * What this file does: Wires concrete Prisma repositories to the service layer so routes import one stable factory instead of constructing dependencies ad hoc.
 * What calls it: API route handlers and server-side jobs.
 * What it calls: Prisma repository classes and service constructors.
 * One thing a junior engineer would likely get wrong when writing something similar: Instantiate repositories directly inside every route file, which makes swapping implementations and tests harder.
 */

import { PrismaListingRepository } from "@/repositories/prisma/prisma-listing-repository";
import { PrismaTransactionRepository } from "@/repositories/prisma/prisma-transaction-repository";
import { DashboardService } from "@/services/dashboard-service";
import { DocumentService } from "@/services/document-service";
import { ListingService } from "@/services/listing-service";
import { TransactionService } from "@/services/transaction-service";

export function createServices() {
  const listingRepository = new PrismaListingRepository();
  const transactionRepository = new PrismaTransactionRepository();

  return {
    listingService: new ListingService(listingRepository),
    dashboardService: new DashboardService(listingRepository, transactionRepository),
    transactionService: new TransactionService(transactionRepository),
    documentService: new DocumentService(transactionRepository)
  };
}
