"use client";

import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useTransaction } from "@/hooks/use-transaction";
import { useTransactionActions } from "@/hooks/use-transaction-actions";
import { documentStatuses, documentVisibilities, transactionStatuses } from "@/domain/models";
import { formatCents, formatDate, formatMoney } from "@/lib/utils";

export function TransactionDetailClient({ transactionId }: { transactionId: string }) {
  const { data, isLoading, error } = useTransaction(transactionId);
  const actions = useTransactionActions(transactionId);

  const [nextStatus, setNextStatus] = useState<(typeof transactionStatuses)[number]>("DUE_DILIGENCE");
  const [offerAmount, setOfferAmount] = useState("1250000");
  const [offerExpiration, setOfferExpiration] = useState("2026-04-20T17:00:00.000Z");
  const [documentTitle, setDocumentTitle] = useState("Seller Disclosure Packet");
  const [documentKind, setDocumentKind] = useState("Disclosure");
  const [documentVisibility, setDocumentVisibility] = useState<(typeof documentVisibilities)[number]>("ALL_PARTIES");

  const [splitOnePercent, setSplitOnePercent] = useState("70");
  const [splitTwoPercent, setSplitTwoPercent] = useState("30");

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-10">
        <Panel>Loading transaction...</Panel>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-10">
        <Panel>
          <p className="font-semibold text-ink">Transaction unavailable.</p>
          <p className="mt-2 text-sm text-slate">{error?.message ?? "No data returned."}</p>
          <Link className="mt-4 inline-block text-sm font-semibold text-pine" href="/dashboard">
            Back to dashboard
          </Link>
        </Panel>
      </div>
    );
  }

  const aggregate = data.transaction;
  const viewerRole = data.user.role;
  const isOperator = viewerRole === "AGENT" || viewerRole === "BROKER";
  const isBuyer = viewerRole === "BUYER";

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link className="text-sm font-semibold text-pine" href="/dashboard">
            Back to dashboard
          </Link>
          <h1 className="mt-3 font-display text-4xl text-ink">{aggregate.listing.streetAddress}</h1>
          <p className="mt-2 text-sm text-slate">
            {aggregate.listing.city}, {aggregate.listing.state} {aggregate.listing.postalCode}
          </p>
        </div>
        <Badge tone="warning">{aggregate.transaction.status.replaceAll("_", " ")}</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.8fr]">
        <Panel>
          <SectionTitle eyebrow="Parties" title="Who is inside this transaction?" />
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <PartyCard label="Buyer" name={aggregate.buyer.name} role={aggregate.buyer.role} />
            <PartyCard label="Seller" name={aggregate.seller.name} role={aggregate.seller.role} />
            <PartyCard label="Agent" name={aggregate.agent.name} role={aggregate.agent.role} />
            <PartyCard label="Broker" name={aggregate.broker.name} role={aggregate.broker.role} />
          </div>

          <SectionTitle className="mt-8" eyebrow="Workflow" title="Status, checklist, and milestones" />
          {isOperator ? (
            <div className="mt-5 flex flex-wrap items-end gap-3">
              <select
                className="rounded-2xl border border-slate/20 bg-surface px-4 py-3 text-sm"
                onChange={(event) => setNextStatus(event.target.value as (typeof transactionStatuses)[number])}
                value={nextStatus}
              >
                {transactionStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
              <Button onClick={() => actions.updateStatus.mutate({ nextStatus })}>Advance status</Button>
            </div>
          ) : null}

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Panel className="p-4">
              <p className="text-sm font-semibold text-ink">Checklist</p>
              <div className="mt-4 space-y-3">
                {aggregate.checklistItems.map((item) => (
                  <div className="flex items-center justify-between gap-3" key={item.id}>
                    <div>
                      <p className="text-sm font-semibold text-ink">{item.title}</p>
                      <p className="text-xs text-slate">{item.category}</p>
                    </div>
                    <Button
                      disabled={!isOperator}
                      onClick={() =>
                        actions.updateChecklist.mutate({
                          itemId: item.id,
                          status: item.status === "COMPLETED" ? "PENDING" : "COMPLETED"
                        })
                      }
                      variant="ghost"
                    >
                      {item.status}
                    </Button>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel className="p-4">
              <p className="text-sm font-semibold text-ink">Milestones</p>
              <div className="mt-4 space-y-3">
                {aggregate.milestones.map((milestone) => (
                  <div className="flex items-center justify-between gap-3" key={milestone.id}>
                    <div>
                      <p className="text-sm font-semibold text-ink">{milestone.type.replaceAll("_", " ")}</p>
                      <p className="text-xs text-slate">Due {formatDate(milestone.dueDate)}</p>
                    </div>
                    <Button
                      disabled={!isOperator}
                      onClick={() =>
                        actions.updateMilestone.mutate({
                          milestoneId: milestone.id,
                          status: milestone.status === "COMPLETED" ? "PENDING" : "COMPLETED"
                        })
                      }
                      variant="ghost"
                    >
                      {milestone.status}
                    </Button>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </Panel>

        <Panel>
          <SectionTitle eyebrow="Economics" title="Offer and closing details" />
          <div className="mt-5 space-y-3 text-sm text-slate">
            <p>
              <span className="font-semibold text-ink">Escrow:</span> {aggregate.transaction.escrowCompany ?? "Not set"}
            </p>
            <p>
              <span className="font-semibold text-ink">Closing:</span> {formatDate(aggregate.transaction.closingDate)}
            </p>
            <p>
              <span className="font-semibold text-ink">Earnest money due:</span>{" "}
              {formatDate(aggregate.transaction.earnestMoneyDueAt)}
            </p>
          </div>

          <div className="mt-6 rounded-3xl bg-surface/80 p-4">
            <p className="text-sm font-semibold text-ink">Submit offer</p>
            <div className="mt-4 space-y-3">
              <input
                className="w-full rounded-2xl border border-slate/20 bg-white px-4 py-3 text-sm"
                onChange={(event) => setOfferAmount(event.target.value)}
                value={offerAmount}
              />
              <input
                className="w-full rounded-2xl border border-slate/20 bg-white px-4 py-3 text-sm"
                onChange={(event) => setOfferExpiration(event.target.value)}
                value={offerExpiration}
              />
              <Button
                disabled={!isBuyer}
                onClick={() =>
                  actions.submitOffer.mutate({
                    amount: Number(offerAmount),
                    financingType: "Conventional",
                    expirationDate: offerExpiration
                  })
                }
              >
                Submit offer
              </Button>
            </div>
          </div>

          <div className="mt-6 rounded-3xl bg-white p-4">
            <p className="text-sm font-semibold text-ink">Commission splits</p>
            <div className="mt-4 space-y-3">
              {aggregate.commissionSplits.map((split) => (
                <div className="flex items-center justify-between text-sm" key={split.id}>
                  <span className="text-slate">{split.roleLabel}</span>
                  <span className="font-semibold text-ink">
                    {split.percentage}% | {formatCents(split.amountCents)}
                  </span>
                </div>
              ))}
              {isOperator ? (
                <div className="grid gap-3">
                  <input
                    className="rounded-2xl border border-slate/20 px-4 py-3 text-sm"
                    onChange={(event) => setSplitOnePercent(event.target.value)}
                    value={splitOnePercent}
                  />
                  <input
                    className="rounded-2xl border border-slate/20 px-4 py-3 text-sm"
                    onChange={(event) => setSplitTwoPercent(event.target.value)}
                    value={splitTwoPercent}
                  />
                  <Button
                    onClick={() =>
                      actions.replaceSplits.mutate({
                        splits: [
                          {
                            recipientUserId: aggregate.agent.id,
                            percentage: Number(splitOnePercent),
                            amountCents: 2572500,
                            roleLabel: "Listing Agent"
                          },
                          {
                            recipientUserId: aggregate.broker.id,
                            percentage: Number(splitTwoPercent),
                            amountCents: 1102500,
                            roleLabel: "Broker"
                          }
                        ]
                      })
                    }
                    variant="secondary"
                  >
                    Recalculate splits
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <SectionTitle eyebrow="Documents" title="E-sign room" />
          <div className="mt-5 space-y-4">
            {aggregate.documents.map((document) => (
              <div className="flex items-center justify-between gap-4 rounded-3xl border border-slate/10 p-4" key={document.id}>
                <div>
                  <p className="font-semibold text-ink">{document.title}</p>
                  <p className="text-xs text-slate">
                    {document.kind} | {document.visibility.replaceAll("_", " ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    disabled={!isOperator}
                    className="rounded-2xl border border-slate/20 bg-surface px-3 py-2 text-sm"
                    defaultValue={document.status}
                    onChange={(event) =>
                      actions.updateDocumentStatus.mutate({
                        documentId: document.id,
                        status: event.target.value as (typeof documentStatuses)[number]
                      })
                    }
                  >
                    {documentStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>

          {isOperator ? (
            <div className="mt-6 grid gap-3 rounded-3xl bg-surface/80 p-4">
              <input
                className="rounded-2xl border border-slate/20 bg-white px-4 py-3 text-sm"
                onChange={(event) => setDocumentTitle(event.target.value)}
                value={documentTitle}
              />
              <input
                className="rounded-2xl border border-slate/20 bg-white px-4 py-3 text-sm"
                onChange={(event) => setDocumentKind(event.target.value)}
                value={documentKind}
              />
              <select
                className="rounded-2xl border border-slate/20 bg-white px-4 py-3 text-sm"
                onChange={(event) => setDocumentVisibility(event.target.value as (typeof documentVisibilities)[number])}
                value={documentVisibility}
              >
                {documentVisibilities.map((visibility) => (
                  <option key={visibility} value={visibility}>
                    {visibility.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
              <Button
                onClick={() =>
                  actions.createDocument.mutate({
                    title: documentTitle,
                    kind: documentKind,
                    visibility: documentVisibility
                  })
                }
              >
                Add document
              </Button>
            </div>
          ) : null}
        </Panel>

        <Panel>
          <SectionTitle eyebrow="Offer history" title="Financial timeline" />
          <div className="mt-5 space-y-4">
            {aggregate.offers.map((offer) => (
              <div className="rounded-3xl border border-slate/10 p-4" key={offer.id}>
                <div className="flex items-center justify-between gap-4">
                  <p className="font-semibold text-ink">{formatMoney(offer.amount)}</p>
                  <Badge tone={offer.status === "ACCEPTED" ? "success" : "warning"}>{offer.status}</Badge>
                </div>
                <p className="mt-2 text-sm text-slate">{offer.financingType}</p>
                <p className="mt-1 text-xs text-slate">Expires {formatDate(offer.expirationDate)}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function SectionTitle({
  eyebrow,
  title,
  className
}: {
  eyebrow: string;
  title: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate">{eyebrow}</p>
      <h2 className="mt-2 font-display text-2xl text-ink">{title}</h2>
    </div>
  );
}

function PartyCard({ label, name, role }: { label: string; name: string; role: string }) {
  return (
    <div className="rounded-3xl bg-surface/70 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate">{label}</p>
      <p className="mt-2 text-lg font-semibold text-ink">{name}</p>
      <p className="text-sm text-slate">{role}</p>
    </div>
  );
}
