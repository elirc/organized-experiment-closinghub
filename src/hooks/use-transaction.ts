/*
 * What this file does: Loads a single transaction detail record keyed by transaction ID.
 * What calls it: src/components/transactions/transaction-detail-client.tsx.
 * What it calls: src/lib/http/client.ts and /api/transactions/[id].
 * One thing a junior engineer would likely get wrong when writing something similar: Reuse one generic query key for every transaction detail request.
 */

"use client";

import { useQuery } from "@tanstack/react-query";

import type { TransactionAggregate, User } from "@/domain/models";
import { fetchJson } from "@/lib/http/client";

export interface TransactionResponse {
  user: User;
  transaction: TransactionAggregate;
}

export function useTransaction(transactionId: string) {
  return useQuery({
    queryKey: ["transaction", transactionId],
    queryFn: () => fetchJson<TransactionResponse>(`/api/transactions/${transactionId}`)
  });
}
