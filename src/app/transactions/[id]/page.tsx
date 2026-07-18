import { TransactionDetailClient } from "@/components/transactions/transaction-detail-client";

export default async function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TransactionDetailClient transactionId={id} />;
}
