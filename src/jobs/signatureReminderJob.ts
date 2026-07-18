/*
 * What this file does: Demonstrates a background workflow that scans for documents still awaiting signature and returns reminder work items.
 * What calls it: Future schedulers, tests, or maintenance scripts can call this job directly.
 * What it calls: src/repositories/prisma/prisma-transaction-repository.ts for the pending-document query.
 * One thing a junior engineer would likely get wrong when writing something similar: Fire emails directly from the route that changed the document instead of isolating reminder selection into a background-friendly job.
 */

import { PrismaTransactionRepository } from "@/repositories/prisma/prisma-transaction-repository";

export async function collectSignatureReminders() {
  const transactionRepository = new PrismaTransactionRepository();
  const pendingDocuments = await transactionRepository.listPendingSignatureDocuments();

  // ⚠️ SENIOR NOTE: Keeping this job side-effect free makes it safe to dry-run, test, and schedule without duplicating notifications accidentally.
  return pendingDocuments.map((document) => ({
    documentId: document.id,
    transactionId: document.transactionId,
    title: document.title
  }));
}
