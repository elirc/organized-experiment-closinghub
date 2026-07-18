/*
 * What this file does: Wraps all transaction mutations so UI components can trigger backend workflows without owning transport details.
 * What calls it: src/components/transactions/transaction-detail-client.tsx.
 * What it calls: src/lib/http/client.ts and the transaction API routes.
 * One thing a junior engineer would likely get wrong when writing something similar: Scatter raw fetch calls across many buttons and forget to invalidate affected queries consistently.
 */

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ChecklistStatus, DocumentStatus, DocumentVisibility, MilestoneStatus, TransactionStatus } from "@/domain/models";
import { fetchJson } from "@/lib/http/client";

export function useTransactionActions(transactionId: string) {
  const queryClient = useQueryClient();

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["transaction", transactionId] })
    ]);
  };

  return {
    updateStatus: useMutation({
      mutationFn: (payload: { nextStatus: TransactionStatus; note?: string }) =>
        fetchJson(`/api/transactions/${transactionId}/status`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        }),
      onSuccess: invalidate
    }),
    submitOffer: useMutation({
      mutationFn: (payload: { amount: number; financingType: string; expirationDate: string }) =>
        fetchJson(`/api/transactions/${transactionId}/offers`, {
          method: "POST",
          body: JSON.stringify(payload)
        }),
      onSuccess: invalidate
    }),
    updateChecklist: useMutation({
      mutationFn: (payload: { itemId: string; status: ChecklistStatus }) =>
        fetchJson(`/api/transactions/${transactionId}/checklists/${payload.itemId}`, {
          method: "PATCH",
          body: JSON.stringify({ status: payload.status })
        }),
      onSuccess: invalidate
    }),
    updateMilestone: useMutation({
      mutationFn: (payload: { milestoneId: string; status: MilestoneStatus }) =>
        fetchJson(`/api/transactions/${transactionId}/milestones/${payload.milestoneId}`, {
          method: "PATCH",
          body: JSON.stringify({ status: payload.status })
        }),
      onSuccess: invalidate
    }),
    createDocument: useMutation({
      mutationFn: (payload: { title: string; kind: string; visibility: DocumentVisibility }) =>
        fetchJson(`/api/transactions/${transactionId}/documents`, {
          method: "POST",
          body: JSON.stringify(payload)
        }),
      onSuccess: invalidate
    }),
    updateDocumentStatus: useMutation({
      mutationFn: (payload: { documentId: string; status: DocumentStatus }) =>
        fetchJson(`/api/transactions/${transactionId}/documents/${payload.documentId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: payload.status })
        }),
      onSuccess: invalidate
    }),
    replaceSplits: useMutation({
      mutationFn: (payload: {
        splits: Array<{ recipientUserId: string; percentage: number; amountCents: number; roleLabel: string }>;
      }) =>
        fetchJson(`/api/transactions/${transactionId}/commission-splits`, {
          method: "PUT",
          body: JSON.stringify(payload)
        }),
      onSuccess: invalidate
    })
  };
}
